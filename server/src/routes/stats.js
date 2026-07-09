import { Router } from 'express';
import { query } from '../db.js';
import { asyncHandler } from '../utils.js';

const router = Router();

// Indicateurs affichés sur le dashboard
router.get('/', asyncHandler(async (req, res) => {
  const totals = await query(`
    SELECT
      COUNT(*)::int AS product_count,
      COALESCE(SUM(quantity), 0)::int AS total_units,
      COALESCE(SUM(quantity * purchase_price), 0)::float AS stock_value
    FROM products
  `);

  const lowStock = await query(`
    SELECT p.id, p.sku, p.name, p.quantity, p.alert_threshold, s.name AS supplier_name
    FROM products p
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    WHERE p.quantity <= p.alert_threshold
    ORDER BY (p.quantity - p.alert_threshold)
  `);

  // Quantités entrées / sorties par jour sur les 7 derniers jours
  const movementsByDay = await query(`
    SELECT
      to_char(created_at, 'YYYY-MM-DD') AS day,
      COALESCE(SUM(CASE WHEN type = 'IN' THEN quantity ELSE 0 END), 0)::int AS total_in,
      COALESCE(SUM(CASE WHEN type = 'OUT' THEN quantity ELSE 0 END), 0)::int AS total_out
    FROM movements
    WHERE created_at >= date_trunc('day', now() - interval '6 days')
    GROUP BY 1
    ORDER BY 1
  `);

  const recentMovements = await query(`
    SELECT m.*, p.name AS product_name, p.sku AS product_sku
    FROM movements m
    JOIN products p ON p.id = m.product_id
    ORDER BY m.created_at DESC, m.id DESC
    LIMIT 8
  `);

  res.json({
    product_count: totals.rows[0].product_count,
    total_units: totals.rows[0].total_units,
    stock_value: totals.rows[0].stock_value,
    low_stock_count: lowStock.rows.length,
    low_stock: lowStock.rows,
    movements_by_day: movementsByDay.rows,
    recent_movements: recentMovements.rows,
  });
}));

export default router;
