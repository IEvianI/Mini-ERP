import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler, isUniqueViolation } from '../utils.js';

const router = Router();

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(`
    SELECT c.*, COUNT(p.id)::int AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id
    GROUP BY c.id
    ORDER BY c.name
  `);
  res.json(rows);
}));

router.post('/', asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Le nom est obligatoire' });

  try {
    const { rows } = await query('INSERT INTO categories (name) VALUES ($1) RETURNING id', [name]);
    res.status(201).json({ id: rows[0].id, name, product_count: 0 });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'Cette catégorie existe déjà' });
    }
    throw err;
  }
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Le nom est obligatoire' });

  try {
    const { rowCount } = await query('UPDATE categories SET name = $1 WHERE id = $2', [name, id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Catégorie introuvable' });
    res.json({ id, name });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: 'Cette catégorie existe déjà' });
    }
    throw err;
  }
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [Number(req.params.id)]);
  if (rowCount === 0) return res.status(404).json({ error: 'Catégorie introuvable' });
  res.status(204).end();
}));

export default router;
