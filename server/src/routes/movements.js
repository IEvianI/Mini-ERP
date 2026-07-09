import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { asyncHandler } from '../utils.js';

const router = Router();

const SELECT_MOVEMENT = `
  SELECT m.*, p.name AS product_name, p.sku AS product_sku
  FROM movements m
  JOIN products p ON p.id = m.product_id
`;

// Historique des mouvements, filtrable par produit et par type
router.get('/', asyncHandler(async (req, res) => {
  const { product_id, type, limit } = req.query;
  const conditions = [];
  const params = [];

  if (product_id) {
    params.push(Number(product_id));
    conditions.push(`m.product_id = $${params.length}`);
  }
  if (type) {
    params.push(String(type));
    conditions.push(`m.type = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(Number(limit) || 200);
  const { rows } = await query(`
    ${SELECT_MOVEMENT}
    ${where}
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT $${params.length}
  `, params);
  res.json(rows);
}));

// Enregistre un mouvement et met à jour le stock du produit
router.post('/', asyncHandler(async (req, res) => {
  const { product_id, type, quantity, reason } = req.body;

  if (!['IN', 'OUT', 'ADJUST'].includes(type)) {
    return res.status(400).json({ error: 'Type de mouvement invalide' });
  }
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty === 0) {
    return res.status(400).json({ error: 'La quantité doit être un entier non nul' });
  }
  if ((type === 'IN' || type === 'OUT') && qty < 0) {
    return res.status(400).json({ error: 'La quantité doit être positive pour une entrée ou une sortie' });
  }

  const found = await query('SELECT * FROM products WHERE id = $1', [Number(product_id)]);
  const product = found.rows[0];
  if (!product) return res.status(404).json({ error: 'Produit introuvable' });

  const delta = type === 'OUT' ? -qty : qty;

  if (product.quantity + delta < 0) {
    return res.status(400).json({
      error: `Stock insuffisant : il reste ${product.quantity} unité(s) de « ${product.name} »`,
    });
  }

  const movementId = await withTransaction(async (q) => {
    await q('UPDATE products SET quantity = quantity + $1 WHERE id = $2', [delta, product.id]);
    const inserted = await q(
      'INSERT INTO movements (product_id, type, quantity, reason) VALUES ($1, $2, $3, $4) RETURNING id',
      [product.id, type, qty, reason ? String(reason).trim() : null]
    );
    return inserted.rows[0].id;
  });

  const { rows } = await query(`${SELECT_MOVEMENT} WHERE m.id = $1`, [movementId]);
  res.status(201).json(rows[0]);
}));

export default router;
