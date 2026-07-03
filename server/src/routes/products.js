import { Router } from 'express';
import db from '../db.js';

const router = Router();

const SELECT_PRODUCT = `
  SELECT p.*, c.name AS category_name, s.name AS supplier_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

// Liste des produits, avec recherche et filtres optionnels
router.get('/', (req, res) => {
  const { search, category_id, low_stock } = req.query;
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(p.name LIKE ? OR p.sku LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category_id) {
    conditions.push('p.category_id = ?');
    params.push(Number(category_id));
  }
  if (low_stock === 'true') {
    conditions.push('p.quantity <= p.alert_threshold');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`${SELECT_PRODUCT} ${where} ORDER BY p.name`).all(...params);
  res.json(rows);
});

// Export CSV du catalogue (séparateur ; pour Excel FR)
router.get('/export/csv', (req, res) => {
  const rows = db.prepare(`${SELECT_PRODUCT} ORDER BY p.sku`).all();

  const escape = (value) => {
    const str = value == null ? '' : String(value);
    return /[";\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
  };

  const header = ['Référence', 'Nom', 'Catégorie', 'Fournisseur', 'Prix achat HT', 'Prix vente TTC', 'Quantité', 'Seuil alerte'];
  const lines = rows.map((p) =>
    [p.sku, p.name, p.category_name, p.supplier_name, p.purchase_price, p.sale_price, p.quantity, p.alert_threshold]
      .map(escape)
      .join(';')
  );
  // BOM pour que Excel détecte l'UTF-8
  const csv = '﻿' + [header.join(';'), ...lines].join('\r\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="produits.csv"');
  res.send(csv);
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`${SELECT_PRODUCT} WHERE p.id = ?`).get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Produit introuvable' });
  res.json(row);
});

function validateProduct(body) {
  if (!body.sku || !String(body.sku).trim()) return 'La référence (SKU) est obligatoire';
  if (!body.name || !String(body.name).trim()) return 'Le nom est obligatoire';
  if (body.purchase_price != null && Number(body.purchase_price) < 0) return 'Le prix d\'achat doit être positif';
  if (body.sale_price != null && Number(body.sale_price) < 0) return 'Le prix de vente doit être positif';
  if (body.quantity != null && (!Number.isInteger(Number(body.quantity)) || Number(body.quantity) < 0)) {
    return 'La quantité doit être un entier positif';
  }
  return null;
}

router.post('/', (req, res) => {
  const error = validateProduct(req.body);
  if (error) return res.status(400).json({ error });

  const b = req.body;
  try {
    const result = db.prepare(`
      INSERT INTO products (sku, name, description, category_id, supplier_id, purchase_price, sale_price, quantity, alert_threshold)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(b.sku).trim(),
      String(b.name).trim(),
      b.description || null,
      b.category_id || null,
      b.supplier_id || null,
      Number(b.purchase_price) || 0,
      Number(b.sale_price) || 0,
      Number(b.quantity) || 0,
      Number(b.alert_threshold) || 5
    );
    const created = db.prepare(`${SELECT_PRODUCT} WHERE p.id = ?`).get(result.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Cette référence (SKU) existe déjà' });
    }
    throw err;
  }
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Produit introuvable' });

  const error = validateProduct({ ...existing, ...req.body });
  if (error) return res.status(400).json({ error });

  const b = { ...existing, ...req.body };
  try {
    db.prepare(`
      UPDATE products
      SET sku = ?, name = ?, description = ?, category_id = ?, supplier_id = ?,
          purchase_price = ?, sale_price = ?, quantity = ?, alert_threshold = ?
      WHERE id = ?
    `).run(
      String(b.sku).trim(),
      String(b.name).trim(),
      b.description || null,
      b.category_id || null,
      b.supplier_id || null,
      Number(b.purchase_price) || 0,
      Number(b.sale_price) || 0,
      Number(b.quantity) || 0,
      Number(b.alert_threshold) || 0,
      id
    );
    res.json(db.prepare(`${SELECT_PRODUCT} WHERE p.id = ?`).get(id));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Cette référence (SKU) existe déjà' });
    }
    throw err;
  }
});

router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  if (result.changes === 0) return res.status(404).json({ error: 'Produit introuvable' });
  res.status(204).end();
});

export default router;
