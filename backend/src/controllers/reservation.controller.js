import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import {getClient, pool}  from '../database/db.js'

// GET /api/reservations?date=2026-07-28&status=confirmed
export const getReservations = asyncHandler(async (req, res) => {
  const { date, status } = req.query;
  const conditions = [];
  const params = [];

  if (date) {
    params.push(date);
    conditions.push(`reservation_time::date = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await pool.query(
    `SELECT r.*, t.table_number, t.capacity
     FROM reservations r
     JOIN restaurant_tables t ON t.id = r.table_id
     ${where}
     ORDER BY reservation_time`,
    params
  );
  res.json({ success: true, count: rows.length, data: rows });
});

// GET /api/reservations/:id
export const getReservation = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, t.table_number, t.capacity
     FROM reservations r JOIN restaurant_tables t ON t.id = r.table_id
     WHERE r.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Reservation not found');
  res.json({ success: true, data: rows[0] });
});

// POST /api/reservations
// Body: { table_id, customer_name, customer_phone, party_size, reservation_time, duration_minutes }
export const createReservation = asyncHandler(async (req, res) => {
if (!req.body) {
        throw new ApiError(400, "Request body is missing");
    }

  const {
    table_id,
    customer_name,
    customer_phone,
    party_size,
    reservation_time,
    duration_minutes = 90,
  } = req.body; 



  if (!table_id || !customer_name || !customer_phone || !party_size || !reservation_time) {
    throw new ApiError(400, 'table_id, customer_name, customer_phone, party_size and reservation_time are required');
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // Lock the table row to avoid race conditions on concurrent bookings
    const tableRes = await client.query(
      'SELECT * FROM restaurant_tables WHERE id = $1 FOR UPDATE',
      [table_id]
    );
    const table = tableRes.rows[0];
    if (!table) throw new ApiError(404, 'Table not found');
    if (table.capacity < party_size) {
      throw new ApiError(400, `Table capacity (${table.capacity}) is less than party size (${party_size})`);
    }
    if (table.status === 'unavailable') {
      throw new ApiError(409, 'Table is marked unavailable');
    }

    // Conflict check: overlapping time window for the same table with an active reservation
    const conflict = await client.query(
      `SELECT id FROM reservations
       WHERE table_id = $1
         AND status = 'confirmed'
         AND (reservation_time, reservation_time + (duration_minutes || ' minutes')::interval)
             OVERLAPS ($2::timestamptz, $2::timestamptz + ($3 || ' minutes')::interval)`,
      [table_id, reservation_time, duration_minutes]
    );
    if (conflict.rows.length > 0) {
      throw new ApiError(409, 'Table already has a reservation that overlaps this time slot');
    }

    const insertRes = await client.query(
      `INSERT INTO reservations
         (table_id, customer_name, customer_phone, party_size, reservation_time, duration_minutes, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'confirmed')
       RETURNING *`,
      [table_id, customer_name, customer_phone, party_size, reservation_time, duration_minutes]
    );

    // Mark table reserved if the reservation is imminent (within 15 minutes)
    const reservedAt = new Date(reservation_time);
    if (reservedAt.getTime() - Date.now() <= 15 * 60 * 1000) {
      await client.query(`UPDATE restaurant_tables SET status = 'reserved' WHERE id = $1`, [table_id]);
    }

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: insertRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// PUT /api/reservations/:id/status
// Body: { status } - confirmed | seated | completed | cancelled | no_show
export const updateReservationStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  const validStatuses = ['confirmed', 'seated', 'completed', 'cancelled', 'no_show'];

  if (!validStatuses.includes(status)) {
    throw new ApiError(400, `status must be one of: ${validStatuses.join(', ')}`);
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE reservations SET status = $1 WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (!rows[0]) throw new ApiError(404, 'Reservation not found');
    const reservation = rows[0];

    // Sync table status with reservation lifecycle
    if (status === 'seated') {
      await client.query(`UPDATE restaurant_tables SET status = 'occupied' WHERE id = $1`, [reservation.table_id]);
    } else if (['completed', 'cancelled', 'no_show'].includes(status)) {
      await client.query(`UPDATE restaurant_tables SET status = 'available' WHERE id = $1`, [reservation.table_id]);
    }

    await client.query('COMMIT');
    res.json({ 
        success: true,
        message: "Update successfully",
        data: reservation 
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/reservations/:id
export const deleteReservation = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM reservations WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Reservation not found');
  res.json({ success: true, message: 'Reservation deleted' });
});

export default {
  getReservations,
  getReservation,
  createReservation,
  updateReservationStatus,
  deleteReservation,
};

