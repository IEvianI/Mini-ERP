import { Router } from 'express';
import db from '../db.js';

const router = Router();

// Indicateurs affichés sur le dashboard
router.get('/', (req, res) => {
  const totals = db.prepare(`
    SELECT
      COUNT(*) AS product_count,
      COALESCE(SUM(quantity), 0) AS total_units,
      COALESCE(SUM(quantity * purchase_price), 0) AS stock_value
    FROM products
  `).get();

  const lowStock = db.prepare(`
    SELECT p.id, p.sku, p.name, p.quantity, p.alert_threshold, s.name AS supplier_name
    FROM products p
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    WHERE p.quantity <= p.alert_threshold
    ORDER BY (p.quantity - p.alert_threshold)
  `).all();

  // Quantités entrées / sorties par jour sur les 7 derniers jours
  const movementsByDay = db.prepare(`
    SELECT
      date(created_at) AS day,
      COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE 0 END), 0) AS total_in,
      COALESCE(SUM(CASE WHEN type = 'OUT' THEN quantity ELSE 0 END), 0) AS total_out
    FROM movements
    WHERE created_at >= datetime('now', '-6 days', 'start of day')
    GROUP BY date(created_at)
    ORDER BY day
  `).all();

  const recentMovements = db.prepare(`
    SELECT m.*, p.name AS product_name, p.sku AS product_sku
    FROM movements m
    JOIN products p ON p.id = m.product_id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 8
  `).all();

  res.json({
    product_count: totals.product_count,
    total_units: totals.total_units,
    stock_value: totals.stock_value,
    low_stock_count: lowStock.length,
    low_stock: lowStock,
    movements_by_day: movementsByDay,
    recent_movements: recentMovements,
  });
});

export default router;
