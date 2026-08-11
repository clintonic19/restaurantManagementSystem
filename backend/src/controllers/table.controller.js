import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import {pool}  from '../database/db.js'

// GET /api/tables?status=available
export const getTables = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const params = [];
  let where = '';
  if (status) {
    params.push(status);
    where = `WHERE status = $1`;
  }
  const { rows } = await pool.query(
    `SELECT * FROM restaurant_tables ${where} ORDER BY table_number`,
    params
  );
  res.json({ success: true, count: rows.length, data: rows });
});

// GET /api/tables/:id
export const getTable = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM restaurant_tables WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Table not found');
  res.json({ success: true, data: rows[0] });
});

// POST /api/tables
export const createTable = asyncHandler(async (req, res) => {
  const { table_number, capacity, status = 'available' } = req.body;
  if (!table_number || !capacity) throw new ApiError(400, 'table_number and capacity are required');

  const { rows } = await pool.query(
    `INSERT INTO restaurant_tables (table_number, capacity, status) VALUES ($1, $2, $3) RETURNING *`,
    [table_number, capacity, status]
  );
  res.status(201).json({ success: true, data: rows[0] });
});

// PUT /api/tables/:id
export const updateTable = asyncHandler(async (req, res) => {
  const { table_number, capacity, status } = req.body;
  const validStatuses = ['available', 'occupied', 'reserved', 'unavailable'];
  if (status && !validStatuses.includes(status)) {
    throw new ApiError(400, `status must be one of: ${validStatuses.join(', ')}`);
  }

  const { rows } = await pool.query(
    `UPDATE restaurant_tables SET
       table_number = COALESCE($1, table_number),
       capacity = COALESCE($2, capacity),
       status = COALESCE($3, status)
     WHERE id = $4 RETURNING *`,
    [table_number, capacity, status, req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Table not found');
  res.json({ success: true, data: rows[0] });
});

// DELETE /api/tables/:id
export const deleteTable = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM restaurant_tables WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Table not found');
  res.json({ success: true, message: 'Table deleted' });
});

// GET /api/tables/available?party_size=4
// Returns tables currently free (not occupied/unavailable) with enough capacity,
// and without an active confirmed reservation in the next 2 hours.
export const findAvailable = asyncHandler(async (req, res) => {
  const partySize = Number(req.query.party_size) || 1;

  const { rows } = await pool.query(
    `SELECT t.* FROM restaurant_tables t
     WHERE t.capacity >= $1
       AND t.status = 'available'
       AND NOT EXISTS (
         SELECT 1 FROM reservations r
         WHERE r.table_id = t.id
           AND r.status = 'confirmed'
           AND r.reservation_time BETWEEN NOW() - INTERVAL '30 minutes' AND NOW() + INTERVAL '2 hours'
       )
     ORDER BY t.capacity ASC`,
    [partySize]
  );

  res.json({ success: true, count: rows.length, data: rows });
});

export default { getTables, getTable, createTable, updateTable, deleteTable, findAvailable };