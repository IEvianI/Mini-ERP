import { Router } from 'express';
import db from '../db.js';

const router = Router();

router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT s.*, COUNT(p.id) AS product_count
    FROM suppliers s
    LEFT JOIN products p ON p.supplier_id = s.id
    GROUP BY s.id
    ORDER BY s.name
  `).all();
  res.json(rows);
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.json(row);
});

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

router.post('/', (req, res) => {
  const parsed = parseSupplier(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const result = db.prepare(
    'INSERT INTO suppliers (name, email, phone, address) VALUES (?, ?, ?, ?)'
  ).run(...parsed.values);
  const created = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ ...created, product_count: 0 });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseSupplier(req.body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const result = db.prepare(
    'UPDATE suppliers SET name = ?, email = ?, phone = ?, address = ? WHERE id = ?'
  ).run(...parsed.values, id);
  if (result.changes === 0) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.json(db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id));
});

router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM suppliers WHERE id = ?').run(Number(req.params.id));
  if (result.changes === 0) return res.status(404).json({ error: 'Fournisseur introuvable' });
  res.status(204).end();
});

export default router;
