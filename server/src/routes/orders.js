import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncHandler } from '../utils.js';

const router = Router();

const SELECT_ORDER = `
  SELECT o.*, s.name AS supplier_name,
    (SELECT COUNT(*)::int FROM order_lines l WHERE l.order_id = o.id) AS line_count,
    (SELECT COALESCE(SUM(l.quantity * l.unit_price), 0)::float FROM order_lines l WHERE l.order_id = o.id) AS total
  FROM orders o
  LEFT JOIN suppliers s ON s.id = o.supplier_id
`;

async function getOrderWithLines(id) {
  const { rows } = await query(`${SELECT_ORDER} WHERE o.id = $1`, [id]);
  const order = rows[0];
  if (!order) return null;
  const lines = await query(`
    SELECT l.*, p.name AS product_name, p.sku AS product_sku
    FROM order_lines l
    JOIN products p ON p.id = l.product_id
    WHERE l.order_id = $1
    ORDER BY l.id
  `, [id]);
  order.lines = lines.rows;
  return order;
}

router.get('/', asyncHandler(async (req, res) => {
  const { status } = req.query;
  const where = status ? 'WHERE o.status = $1' : '';
  const params = status ? [String(status)] : [];
  const { rows } = await query(`${SELECT_ORDER} ${where} ORDER BY o.created_at DESC, o.id DESC`, params);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const order = await getOrderWithLines(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  res.json(order);
}));

// Crée une commande fournisseur avec ses lignes
router.post('/', asyncHandler(async (req, res) => {
  const { supplier_id, lines } = req.body;

  const found = await query('SELECT * FROM suppliers WHERE id = $1', [Number(supplier_id)]);
  const supplier = found.rows[0];
  if (!supplier) return res.status(400).json({ error: 'Fournisseur invalide' });

  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'La commande doit contenir au moins une ligne' });
  }
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Chaque ligne doit avoir une quantité entière positive' });
    }
    const product = await query('SELECT id FROM products WHERE id = $1', [Number(line.product_id)]);
    if (!product.rows[0]) return res.status(400).json({ error: 'Produit invalide dans les lignes' });
  }

  const orderId = await withTransaction(async (q) => {
    const next = await q('SELECT COALESCE(MAX(id), 0) + 1 AS next FROM orders');
    const year = new Date().getFullYear();
    const reference = `CMD-${year}-${String(next.rows[0].next).padStart(4, '0')}`;

    const inserted = await q(
      'INSERT INTO orders (reference, supplier_id) VALUES ($1, $2) RETURNING id',
      [reference, supplier.id]
    );

    for (const line of lines) {
      const product = await q('SELECT purchase_price FROM products WHERE id = $1', [Number(line.product_id)]);
      const unitPrice = line.unit_price != null ? Number(line.unit_price) : product.rows[0].purchase_price;
      await q(
        'INSERT INTO order_lines (order_id, product_id, quantity, unit_price) VALUES ($1, $2, $3, $4)',
        [inserted.rows[0].id, Number(line.product_id), Number(line.quantity), unitPrice]
      );
    }
    return inserted.rows[0].id;
  });

  res.status(201).json(await getOrderWithLines(orderId));
}));

// Réceptionne une commande : le stock de chaque produit est incrémenté
// et un mouvement d'entrée est créé pour garder la traçabilité
router.post('/:id/receive', asyncHandler(async (req, res) => {
  const order = await getOrderWithLines(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  if (order.status !== 'PENDING') {
    return res.status(400).json({ error: 'Seule une commande en attente peut être réceptionnée' });
  }

  await withTransaction(async (q) => {
    for (const line of order.lines) {
      await q('UPDATE products SET quantity = quantity + $1 WHERE id = $2', [line.quantity, line.product_id]);
      await q(
        "INSERT INTO movements (product_id, type, quantity, reason) VALUES ($1, 'IN', $2, $3)",
        [line.product_id, line.quantity, `Réception commande ${order.reference}`]
      );
    }
    await q("UPDATE orders SET status = 'RECEIVED', received_at = now() WHERE id = $1", [order.id]);
  });

  res.json(await getOrderWithLines(order.id));
}));

// Annule une commande en attente
router.post('/:id/cancel', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM orders WHERE id = $1', [Number(req.params.id)]);
  const order = rows[0];
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  if (order.status !== 'PENDING') {
    return res.status(400).json({ error: 'Seule une commande en attente peut être annulée' });
  }

  await query("UPDATE orders SET status = 'CANCELLED' WHERE id = $1", [order.id]);
  res.json(await getOrderWithLines(order.id));
}));

export default router;
