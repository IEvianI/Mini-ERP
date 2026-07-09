import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils.js';

const router = Router();

router.get('/', asyncHandler(async (req, res) => {
  const { rows } = await query(`
    SELECT s.*, COUNT(p.id)::int AS product_count
    FROM suppliers s
    LEFT JOIN products p ON p.supplier_id = s.id
    GROUP BY s.id
    ORDER BY s.name
  `);
  res.json(rows);
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM suppliers WHERE id = $1', [Number(req.params.id)]);
  if (!rows[0]) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.json(rows[0]);
}));

function parseSupplier(body) {
  const name = String(body.name || '').trim();
  if (!name) return { error: 'Le nom est obligatoire' };
  return {
    values: [
      name,
      body.email ? String(body.email).trim() : null,
      body.phone ? String(body.phone).trim() : null,
      body.address ? String(body.address).trim() : null,
    ],
  };
}

router.post('/', asyncHandler(async (req, res) => {
  const parsed = parseSupplier(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const { rows } = await query(
    'INSERT INTO suppliers (name, email, phone, address) VALUES ($1, $2, $3, $4) RETURNING *',
    parsed.values
  );
  res.status(201).json({ ...rows[0], product_count: 0 });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseSupplier(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const { rows, rowCount } = await query(
    'UPDATE suppliers SET name = $1, email = $2, phone = $3, address = $4 WHERE id = $5 RETURNING *',
    [...parsed.values, id]
  );
  if (rowCount === 0) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.json(rows[0]);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM suppliers WHERE id = $1', [Number(req.params.id)]);
  if (rowCount === 0) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.status(204).end();
}));

export default router;
