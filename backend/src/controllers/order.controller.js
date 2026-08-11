import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import { pool, getClient } from '../database/db.js'

// GET /api/orders?status=&table_id=&date=
export const getOrders = asyncHandler(async (req, res) => {
  const { status, table_id, date } = req.query;
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (table_id) {
    params.push(table_id);
    conditions.push(`o.table_id = $${params.length}`);
  }
  if (date) {
    params.push(date);
    conditions.push(`o.created_at::date = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await pool.query(
    `SELECT o.*, t.table_number
     FROM orders o
     LEFT JOIN restaurant_tables t ON t.id = o.table_id
     ${where}
     ORDER BY o.created_at DESC`,
    params
  );
  res.json({ success: true, count: rows.length, data: rows });
});

// GET /api/orders/:id
export const getOrder = asyncHandler(async (req, res) => {
  const orderRes = await pool.query(
    `SELECT o.*, t.table_number FROM orders o LEFT JOIN restaurant_tables t ON t.id = o.table_id WHERE o.id = $1`,
    [req.params.id]
  );
  if (!orderRes.rows[0]) throw new ApiError(404, 'Order not found');

  const items = await pool.query(
    `SELECT oi.*, mi.name AS menu_item_name
     FROM order_items oi JOIN menu_items mi ON mi.id = oi.menu_item_id
     WHERE oi.order_id = $1`,
    [req.params.id]
  );

  res.json({ success: true, data: { ...orderRes.rows[0], items: items.rows } });
});

/**
 * POST /api/orders
 * Body: {
 *   table_id?: number,        // required for dine_in
 *   order_type: 'dine_in' | 'takeaway' | 'delivery',
 *   customer_name?: string,
 *   items: [{ menu_item_id, quantity }]
 * }
 *
 * Order processing logic:
 *  1. Validate table availability (dine-in only).
 *  2. Validate every menu item exists and is available.
 *  3. Verify enough inventory stock exists for the requested quantities.
 *  4. Insert order + order_items, compute total.
 *  5. Deduct inventory per recipe (menu_item_ingredients) and log the transaction.
 *  6. Mark the table occupied (dine-in).
 * All steps run inside a single DB transaction so a failure rolls everything back.
 */
export const createOrder = asyncHandler(async (req, res) => {
  const { table_id, order_type = 'dine_in', customer_name, items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'items must be a non-empty array of { menu_item_id, quantity }');
  }
  if (order_type === 'dine_in' && !table_id) {
    throw new ApiError(400, 'table_id is required for dine_in orders');
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // ---- 1. Table availability check (dine-in) ----
    if (table_id) {
      const tableRes = await client.query('SELECT * FROM restaurant_tables WHERE id = $1 FOR UPDATE', [table_id]);
      const table = tableRes.rows[0];
      if (!table) throw new ApiError(404, 'Table not found');
      if (table.status === 'unavailable') {
        throw new ApiError(409, 'Table is unavailable');
      }
      // occupied/reserved tables can still take an order if it's the party already seated there;
      // we only hard-block on 'unavailable'. Adjust here if stricter rules are needed.
    }

    // ---- 2. Validate menu items & compute totals ----
    let totalAmount = 0;
    const orderLines = [];
    for (const line of items) {
      if (!line.menu_item_id || !line.quantity || line.quantity <= 0) {
        throw new ApiError(400, 'Each item requires menu_item_id and a positive quantity');
      }
      const menuRes = await client.query(
        'SELECT * FROM menu_items WHERE id = $1 FOR UPDATE',
        [line.menu_item_id]
      );
      const menuItem = menuRes.rows[0];
      if (!menuItem) throw new ApiError(404, `Menu item ${line.menu_item_id} not found`);
      if (!menuItem.is_available) throw new ApiError(409, `"${menuItem.name}" is currently unavailable`);

      const subtotal = Number(menuItem.price) * line.quantity;
      totalAmount += subtotal;
      orderLines.push({ menuItem, quantity: line.quantity, subtotal });
    }

    // ---- 3. Verify sufficient inventory for every ingredient across all lines ----
    const requiredByInventory = new Map(); // inventory_id -> total quantity needed
    for (const { menuItem, quantity } of orderLines) {
      const ingredients = await client.query(
        'SELECT * FROM menu_item_ingredients WHERE menu_item_id = $1',
        [menuItem.id]
      );
      for (const ing of ingredients.rows) {
        const needed = Number(ing.quantity_required) * quantity;
        requiredByInventory.set(
          ing.inventory_id,
          (requiredByInventory.get(ing.inventory_id) || 0) + needed
        );
      }
    }

    const stockShortfalls = [];
    const stockRows = new Map();
    for (const [inventoryId, neededQty] of requiredByInventory.entries()) {
      const invRes = await client.query('SELECT * FROM inventory WHERE id = $1 FOR UPDATE', [inventoryId]);
      const invRow = invRes.rows[0];
      if (!invRow) throw new ApiError(500, `Inventory item ${inventoryId} referenced by a recipe no longer exists`);
      stockRows.set(inventoryId, invRow);
      if (Number(invRow.quantity) < neededQty) {
        stockShortfalls.push({
          item_name: invRow.item_name,
          available: Number(invRow.quantity),
          required: neededQty,
          unit: invRow.unit,
        });
      }
    }
    if (stockShortfalls.length > 0) {
      throw new ApiError(409, 'Insufficient inventory to fulfill this order', stockShortfalls);
    }

    // ---- 4. Insert order + order_items ----
 const orderRes = await client.query(
      `INSERT INTO orders (table_id, order_type, customer_name, total_amount, status)
       VALUES ($1, $2, $3, $4, 'pending') RETURNING *`,
      [table_id || null, order_type, customer_name || null, totalAmount]
    );
    const order = orderRes.rows[0];

    for (const { menuItem, quantity, subtotal } of orderLines) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [order.id, menuItem.id, quantity, menuItem.price, subtotal]
      );
    }

    // ---- 5. Deduct inventory & log transactions ----
    for (const [inventoryId, neededQty] of requiredByInventory.entries()) {
      await client.query(
        `UPDATE inventory SET quantity = quantity - $1, updated_at = NOW() WHERE id = $2`,
        [neededQty, inventoryId]
      );
      await client.query(
        `INSERT INTO inventory_transactions (inventory_id, change_amount, reason, order_id)
         VALUES ($1, $2, $3, $4)`,
        [inventoryId, -neededQty, `Order #${order.id}`, order.id]
      );
    }

    // ---- 6. Mark table occupied for dine-in ----
    if (table_id) {
      await client.query(`UPDATE restaurant_tables SET status = 'occupied' WHERE id = $1`, [table_id]);
    }

    await client.query('COMMIT');

    // Collect any items that dropped to/below reorder level, for a helpful response hint
    const lowStockWarnings = [];
    for (const [inventoryId, neededQty] of requiredByInventory.entries()) {
      const before = stockRows.get(inventoryId);
      const remaining = Number(before.quantity) - neededQty;
      if (remaining <= Number(before.reorder_level)) {
        lowStockWarnings.push({ item_name: before.item_name, remaining, reorder_level: Number(before.reorder_level) });
      }
    }

    res.status(201).json({
      success: true,
      data: { ...order, items: orderLines.map((l) => ({ menu_item_id: l.menuItem.id, name: l.menuItem.name, quantity: l.quantity, subtotal: l.subtotal })) },
      low_stock_warnings: lowStockWarnings.length ? lowStockWarnings : undefined,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// PUT /api/orders/:id/status
// Body: { status } - pending | preparing | ready | served | completed | cancelled
export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
  
  if (!validStatuses.includes(status)) {
    throw new ApiError(400, `status must be one of: ${validStatuses.join(', ')}`);
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE orders SET status = $1 WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (!rows[0]) throw new ApiError(404, 'Order not found');
    const order = rows[0];

    // Free up the table once an order is completed or cancelled (dine-in only)
    if (order.table_id && ['completed', 'cancelled'].includes(status)) {
      // Only free the table if there's no other active order still open on it
      const activeOrders = await client.query(
        `SELECT id FROM orders WHERE table_id = $1 AND status NOT IN ('completed','cancelled') AND id != $2`,
        [order.table_id, order.id]
      );
      if (activeOrders.rows.length === 0) {
        await client.query(`UPDATE restaurant_tables SET status = 'available' WHERE id = $1`, [order.table_id]);
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, data: order });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

// DELETE /api/orders/:id  (hard delete - use status=cancelled for normal cancellation flow)
export const deleteOrder = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM orders WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Order not found');
  res.json({ success: true, message: 'Order deleted' });
});

export default { getOrders, getOrder, createOrder, updateOrderStatus, deleteOrder };


