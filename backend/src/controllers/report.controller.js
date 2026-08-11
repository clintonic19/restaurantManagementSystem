import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import { pool, getClient } from '../database/db.js'

// GET /api/reports/sales/daily?date=2026-07-28
export const dailySales = asyncHandler(async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);

  const summary = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE status != 'cancelled') AS order_count,
       COALESCE(SUM(total_amount) FILTER (WHERE status != 'cancelled'), 0) AS total_revenue,
       COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_orders
     FROM orders
     WHERE created_at::date = $1`,
    [date]
  );

  const byType = await pool.query(
    `SELECT order_type, COUNT(*) AS order_count, COALESCE(SUM(total_amount), 0) AS revenue
     FROM orders WHERE created_at::date = $1 AND status != 'cancelled'
     GROUP BY order_type`,
    [date]
  );

  const topItems = await pool.query(
    `SELECT mi.name, SUM(oi.quantity) AS units_sold, SUM(oi.subtotal) AS revenue
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN menu_items mi ON mi.id = oi.menu_item_id
     WHERE o.created_at::date = $1 AND o.status != 'cancelled'
     GROUP BY mi.name
     ORDER BY revenue DESC
     LIMIT 10`,
    [date]
  );

  res.json({
    success: true,
    date,
    summary: summary.rows[0],
    by_order_type: byType.rows,
    top_selling_items: topItems.rows,
  });
});

// GET /api/reports/sales/range?start=2026-07-01&end=2026-07-28
export const salesRange = asyncHandler(async (req, res) => {
  const { start, end } = req.query;
  if (!start || !end) {
    return res.status(400).json({ success: false, message: 'start and end query params (YYYY-MM-DD) are required' });
  }

  const { rows } = await pool.query(
    `SELECT created_at::date AS date,
            COUNT(*) FILTER (WHERE status != 'cancelled') AS order_count,
            COALESCE(SUM(total_amount) FILTER (WHERE status != 'cancelled'), 0) AS revenue
     FROM orders
     WHERE created_at::date BETWEEN $1 AND $2
     GROUP BY created_at::date
     ORDER BY date`,
    [start, end]
  );

  const totals = rows.reduce(
    (acc, r) => {
      acc.order_count += Number(r.order_count);
      acc.revenue += Number(r.revenue);
      return acc;
    },
    { order_count: 0, revenue: 0 }
  );

  res.json({ success: true, start, end, daily: rows, totals });
});

// GET /api/reports/stock-alerts - items at/below reorder level
export const stockAlerts = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, item_name, quantity, reorder_level, unit
     FROM inventory
     WHERE quantity <= reorder_level
     ORDER BY (quantity - reorder_level) ASC`
  );
  res.json({ success: true, count: rows.length, data: rows });
});

// GET /api/reports/dashboard - quick overview for the admin panel landing page
export const dashboard = asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);

  const [ordersToday, activeOrders, tablesStatus, lowStock, reservationsToday] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders WHERE created_at::date = $1 AND status != 'cancelled'`,
      [today]
    ),
    pool.query(`SELECT COUNT(*) AS count FROM orders WHERE status IN ('pending','preparing','ready')`),
    pool.query(`SELECT status, COUNT(*) AS count FROM restaurant_tables GROUP BY status`),
    pool.query(`SELECT COUNT(*) AS count FROM inventory WHERE quantity <= reorder_level`),
    pool.query(
      `SELECT COUNT(*) AS count FROM reservations WHERE reservation_time::date = $1 AND status = 'confirmed'`,
      [today]
    ),
  ]);

  res.json({
    success: true,
    data: {
      today_orders: Number(ordersToday.rows[0].count),
      today_revenue: Number(ordersToday.rows[0].revenue),
      active_orders_in_kitchen: Number(activeOrders.rows[0].count),
      tables_by_status: tablesStatus.rows,
      low_stock_items: Number(lowStock.rows[0].count),
      reservations_today: Number(reservationsToday.rows[0].count),
    },
  });
});

export default { dailySales, salesRange, stockAlerts, dashboard };
