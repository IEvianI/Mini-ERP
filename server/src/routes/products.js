import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler, isUniqueViolation } from '../utils.js';

const router = Router();

const SELECT_PRODUCT = `
  SELECT p.*, c.name AS category_name, s.name AS supplier_name
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

// Liste des produits, avec recherche et filtres optionnels
router.get('/', asyncHandler(async (req, res) => {
  const { search, category_id, low_stock } = req.query;
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`);
  }
  if (category_id) {
    params.push(Number(category_id));
    conditions.push(`p.category_id = $${params.length}`);
  }
  if (low_stock === 'true') {
    conditions.push('p.quantity <= p.alert_threshold');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(`${SELECT_PRODUCT} ${where} ORDER BY p.name`, params);
  res.json(rows);
}));

// Export CSV du catalogue (séparateur ; pour Excel FR)
router.get('/export/csv', asyncHandler(async (req, res) => {
  const { rows } = await query(`${SELECT_PRODUCT} ORDER BY p.sku`);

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
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(`${SELECT_PRODUCT} WHERE p.id = $1`, [Number(req.params.id)]);
  if (!rows[0]) return res.status(404).json({ error: 'Produit introuvable' });
  res.json(rows[0]);
}));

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

function productValues(b) {
  return [
    String(b.sku).trim(),
    String(b.name).trim(),
    b.description || null,
    b.category_id || null,
    b.supplier_id || null,
    Number(b.purchase_price) || 0,
    Number(b.sale_price) || 0,
    Number(b.quantity) || 0,
    Number(b.alert_threshold) || 0,
  ];
}

router.post('/', asyncHandler(async (req, res) => {
  const error = validateProduct(req.body);
  if (error) return res.status(400).json({ error });

  const values = productValues({ alert_threshold: 5, ...req.body });
  try {
    const { rows } = await query(`
      INSERT INTO products (sku, name, description, category_id, supplier_id, purchase_price, sale_price, quantity, alert_threshold)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id
    `, values);
    const created = await query(`${SELECT_PRODUCT} WHERE p.id = $1`, [rows[0].id]);
    res.status(201).json(created.rows[0]);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'Cette référence (SKU) existe déjà' });
    }
    throw err;
  }
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await query('SELECT * FROM products WHERE id = $1', [id]);
  if (!existing.rows[0]) return res.status(404).json({ error: 'Produit introuvable' });

  const merged = { ...existing.rows[0], ...req.body };
  const error = validateProduct(merged);
  if (error) return res.status(400).json({ error });

  try {
    await query(`
      UPDATE products
      SET sku = $1, name = $2, description = $3, category_id = $4, supplier_id = $5,
          purchase_price = $6, sale_price = $7, quantity = $8, alert_threshold = $9
      WHERE id = $10
    `, [...productValues(merged), id]);
    const { rows } = await query(`${SELECT_PRODUCT} WHERE p.id = $1`, [id]);
    res.json(rows[0]);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'Cette référence (SKU) existe déjà' });
    }
    throw err;
  }
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM products WHERE id = $1', [Number(req.params.id)]);
  if (rowCount === 0) return res.status(404).json({ error: 'Produit introuvable' });
  res.status(204).end();
}));

export default router;
