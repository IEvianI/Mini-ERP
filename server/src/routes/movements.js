import { Router } from 'express';
import db from '../db.js';

const router = Router();

// Historique des mouvements, filtrable par produit et par type
router.get('/', (req, res) => {
  const { product_id, type, limit } = req.query;
  const conditions = [];
  const params = [];

  if (product_id) {
    conditions.push('m.product_id = ?');
    params.push(Number(product_id));
  }
  if (type) {
    conditions.push('m.type = ?');
    params.push(String(type));
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT m.*, p.name AS product_name, p.sku AS product_sku
    FROM movements m
    JOIN products p ON p.id = m.product_id
    ${where}
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT ?
  `).all(...params, Number(limit) || 200);
  res.json(rows);
});

// Enregistre un mouvement et met à jour le stock du produit
router.post('/', (req, res) => {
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

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(product_id));
  if (!product) return res.status(404).json({ error: 'Produit introuvable' });

  const delta = type === 'OUT' ? -qty : qty;

  if (product.quantity + delta < 0) {
    return res.status(400).json({
      error: `Stock insuffisant : il reste ${product.quantity} unité(s) de « ${product.name} »`,
    });
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE products SET quantity = quantity + ? WHERE id = ?').run(delta, product.id);
    const result = db.prepare(
      'INSERT INTO movements (product_id, type, quantity, reason) VALUES (?, ?, ?, ?)'
    ).run(product.id, type, qty, reason ? String(reason).trim() : null);
    db.exec('COMMIT');

    const created = db.prepare(`
      SELECT m.*, p.name AS product_name, p.sku AS product_sku
      FROM movements m JOIN products p ON p.id = m.product_id
      WHERE m.id = ?
    `).get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

export default router;
