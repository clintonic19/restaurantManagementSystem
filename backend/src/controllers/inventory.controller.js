import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import {pool, getClient } from '../database/db.js'

// GET /api/inventory?low_stock=true
export const getInventory = asyncHandler(async (req, res) => {
  const { low_stock } = req.query;
  
  const where = low_stock === 'true' ? 'WHERE quantity <= reorder_level' : '';

  const { rows } = await pool.query (`SELECT * FROM inventory ${where} ORDER BY item_name`);

  res.json({ success: true, count: rows.length, data: rows });

});

// GET /api/inventory/:id
export const getInventoryItem = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM inventory WHERE id = $1', [req.params.id]);

  if (!rows[0]) throw new ApiError(404, 'Inventory item not found');

  res.json({ success: true, data: rows[0] });
});

// POST /api/inventory
export const createInventoryItem = asyncHandler(async (req, res) => {

  const { item_name, unit, quantity = 0, reorder_level = 0, unit_cost = 0 } = req.body;

  if (!item_name || !unit) throw new ApiError(400, 'item_name and unit are required');

  const { rows } = await pool.query(
    `INSERT INTO inventory (item_name, unit, quantity, reorder_level, unit_cost)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [item_name, unit, quantity, reorder_level, unit_cost]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

// PUT /api/inventory/:id  (edit metadata, not stock quantity - use /restock or /adjust for that)
export const updateInventoryItem = asyncHandler(async (req, res) => {
  const { item_name, unit, reorder_level, unit_cost } = req.body;

  const { rows } = await pool.query(
    `UPDATE inventory SET
       item_name = COALESCE($1, item_name),
       unit = COALESCE($2, unit),
       reorder_level = COALESCE($3, reorder_level),
       unit_cost = COALESCE($4, unit_cost),
       updated_at = NOW()
     WHERE id = $5 RETURNING *`,
    [item_name, unit, reorder_level, unit_cost, req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Inventory item not found');
  res.json({ success: true, data: rows[0] });
});

// POST /api/inventory/:id/restock   Body: { quantity } - positive amount to add
export const restock = asyncHandler(async (req, res) => {
  const { quantity, reason = 'manual restock' } = req.body;

  if (!quantity || quantity <= 0) throw new ApiError(400, 'quantity must be a positive number');

  const client = await getClient();

  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE inventory SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [quantity, req.params.id]
    );
    if (!rows[0]) throw new ApiError(404, 'Inventory item not found');

    await client.query(
      `INSERT INTO inventory_transactions (inventory_id, change_amount, reason) VALUES ($1, $2, $3)`,
      [req.params.id, quantity, reason]
    );
    await client.query('COMMIT');
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// POST /api/inventory/:id/adjust  Body: { quantity, reason } - can be negative (e.g. spoilage/waste)
export const adjust = asyncHandler(async (req, res) => {
  const { quantity, reason = 'manual adjustment' } = req.body;

  if (quantity === undefined || quantity === 0) throw new ApiError(400, 'quantity (non-zero) is required');

  const client = await getClient();

  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM inventory WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!current.rows[0]) throw new ApiError(404, 'Inventory item not found');
    if (Number(current.rows[0].quantity) + Number(quantity) < 0) {
      throw new ApiError(400, 'Adjustment would result in negative stock');
    }

    const { rows } = await client.query(
      `UPDATE inventory SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [quantity, req.params.id]
    );

    await client.query(
      `INSERT INTO inventory_transactions (inventory_id, change_amount, reason) VALUES ($1, $2, $3)`,
      [req.params.id, quantity, reason]
    );

    await client.query('COMMIT');

    res.json({ success: true, data: rows[0] });

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/inventory/:id
export const deleteInventoryItem = asyncHandler(async (req, res) => {

  const { rows } = await pool.query('DELETE FROM inventory WHERE id = $1 RETURNING id', [req.params.id]);

  if (!rows[0]) throw new ApiError(404, 'Inventory item not found');

  res.json({ success: true, message: 'Inventory item deleted' });
});

// GET /api/inventory/:id/transactions - audit trail
export const getTransactions = asyncHandler(async (req, res) => {
  
  const { rows } = await pool.query(
    `SELECT * FROM inventory_transactions WHERE inventory_id = $1 ORDER BY created_at DESC LIMIT 100`,
    [req.params.id]
  );
  res.json({ success: true, count: rows.length, data: rows });
});

export default {
  getInventory,
  getInventoryItem,
  createInventoryItem,
  updateInventoryItem,
  restock,
  adjust,
  deleteInventoryItem,
  getTransactions,
};
