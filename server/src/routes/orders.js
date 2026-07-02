import { Router } from 'express';
import db from '../db.js';

const router = Router();

const SELECT_ORDER = `
  SELECT o.*, s.name AS supplier_name,
    (SELECT COUNT(*) FROM order_lines l WHERE l.order_id = o.id) AS line_count,
    (SELECT COALESCE(SUM(l.quantity * l.unit_price), 0) FROM order_lines l WHERE l.order_id = o.id) AS total
  FROM orders o
  LEFT JOIN suppliers s ON s.id = o.supplier_id
`;

function getOrderWithLines(id) {
  const order = db.prepare(`${SELECT_ORDER} WHERE o.id = ?`).get(id);
  if (!order) return null;
  order.lines = db.prepare(`
    SELECT l.*, p.name AS product_name, p.sku AS product_sku
    FROM order_lines l
    JOIN products p ON p.id = l.product_id
    WHERE l.order_id = ?
    ORDER BY l.id
  `).all(id);
  return order;
}

router.get('/', (req, res) => {
  const { status } = req.query;
  const where = status ? 'WHERE o.status = ?' : '';
  const params = status ? [String(status)] : [];
  const rows = db.prepare(`${SELECT_ORDER} ${where} ORDER BY o.created_at DESC, o.id DESC`).all(...params);
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const order = getOrderWithLines(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  res.json(order);
});

// Crée une commande fournisseur avec ses lignes
router.post('/', (req, res) => {
  const { supplier_id, lines } = req.body;

  const supplier = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(Number(supplier_id));
  if (!supplier) return res.status(400).json({ error: 'Fournisseur invalide' });

  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ error: 'La commande doit contenir au moins une ligne' });
  }
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ error: 'Chaque ligne doit avoir une quantité entière positive' });
    }
    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(Number(line.product_id));
    if (!product) return res.status(400).json({ error: 'Produit invalide dans les lignes' });
  }

  db.exec('BEGIN');
  try {
    const nextId = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next FROM orders').get()).next;
    const year = new Date().getFullYear();
    const reference = `CMD-${year}-${String(nextId).padStart(4, '0')}`;

    const result = db.prepare('INSERT INTO orders (reference, supplier_id) VALUES (?, ?)').run(
      reference,
      supplier.id
    );

    const insertLine = db.prepare(
      'INSERT INTO order_lines (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)'
    );
    for (const line of lines) {
      const product = db.prepare('SELECT purchase_price FROM products WHERE id = ?').get(Number(line.product_id));
      const unitPrice = line.unit_price != null ? Number(line.unit_price) : product.purchase_price;
      insertLine.run(result.lastInsertRowid, Number(line.product_id), Number(line.quantity), unitPrice);
    }
    db.exec('COMMIT');

    res.status(201).json(getOrderWithLines(result.lastInsertRowid));
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

// Réceptionne une commande : le stock de chaque produit est incrémenté
// et un mouvement d'entrée est créé pour garder la traçabilité
router.post('/:id/receive', (req, res) => {
  const order = getOrderWithLines(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  if (order.status !== 'PENDING') {
    return res.status(400).json({ error: 'Seule une commande en attente peut être réceptionnée' });
  }

  db.exec('BEGIN');
  try {
    const updateStock = db.prepare('UPDATE products SET quantity = quantity + ? WHERE id = ?');
    const insertMovement = db.prepare(
      "INSERT INTO movements (product_id, type, quantity, reason) VALUES (?, 'IN', ?, ?)"
    );
    for (const line of order.lines) {
      updateStock.run(line.quantity, line.product_id);
      insertMovement.run(line.product_id, line.quantity, `Réception commande ${order.reference}`);
    }
    db.prepare(
      "UPDATE orders SET status = 'RECEIVED', received_at = datetime('now') WHERE id = ?"
    ).run(order.id);
    db.exec('COMMIT');

    res.json(getOrderWithLines(order.id));
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

// Annule une commande en attente
router.post('/:id/cancel', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Commande introuvable' });
  if (order.status !== 'PENDING') {
    return res.status(400).json({ error: 'Seule une commande en attente peut être annulée' });
  }

  db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE id = ?").run(order.id);
  res.json(getOrderWithLines(order.id));
});

export default router;
