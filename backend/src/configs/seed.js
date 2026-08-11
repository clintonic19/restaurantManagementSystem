/**
 * Populates sample data: tables, inventory, menu items, and recipes.
 * Run AFTER `npm run db:init`.
 *
 * Usage: node src/db/seed.js
 */
import dotenv from 'dotenv';
dotenv.config();

import { pool } from '../database/db.js'

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Tables
    const tables = [
      ['T1', 2], ['T2', 2], ['T3', 4], ['T4', 4], ['T5', 6], ['T6', 8],
    ];
    for (const [num, cap] of tables) {
      await client.query(
        `INSERT INTO restaurant_tables (table_number, capacity) VALUES ($1, $2)
         ON CONFLICT (table_number) DO NOTHING`,
        [num, cap]
      );
    }

    // Inventory
    const inventoryItems = [
      ['Tomato', 'kg', 20, 5, 1.5],
      ['Mozzarella Cheese', 'kg', 10, 3, 6.0],
      ['Pizza Dough', 'pcs', 30, 10, 0.8],
      ['Chicken Breast', 'kg', 15, 4, 5.5],
      ['Basil', 'g', 500, 100, 0.02],
      ['Spaghetti', 'kg', 12, 3, 2.0],
      ['Olive Oil', 'l', 8, 2, 7.0],
      ['Lettuce', 'kg', 6, 2, 2.0],
    ];
    for (const [name, unit, qty, reorder, cost] of inventoryItems) {
      await client.query(
        `INSERT INTO inventory (item_name, unit, quantity, reorder_level, unit_cost)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (item_name) DO NOTHING`,
        [name, unit, qty, reorder, cost]
      );
    }

    // Menu items
    const menuItems = [
      ['Margherita Pizza', 'Classic tomato, mozzarella and basil', 'Pizza', 12.99],
      ['Chicken Caesar Salad', 'Grilled chicken, lettuce, parmesan', 'Salad', 10.5],
      ['Spaghetti Aglio e Olio', 'Garlic and olive oil spaghetti', 'Pasta', 11.0],
    ];
    const menuIds = {};
    for (const [name, desc, cat, price] of menuItems) {
      const { rows } = await client.query(
        `INSERT INTO menu_items (name, description, category, price) VALUES ($1,$2,$3,$4)
         ON CONFLICT DO NOTHING RETURNING id`,
        [name, desc, cat, price]
      );
      if (rows[0]) menuIds[name] = rows[0].id;
    }

    // Helper to get inventory id by name
    const invId = async (name) => {
      const { rows } = await client.query('SELECT id FROM inventory WHERE item_name = $1', [name]);
      return rows[0]?.id;
    };

    // Recipes (only if the menu item was newly inserted this run)
    if (menuIds['Margherita Pizza']) {
      await client.query(
        `INSERT INTO menu_item_ingredients (menu_item_id, inventory_id, quantity_required) VALUES
         ($1,$2,0.15), ($1,$3,0.2), ($1,$4,1), ($1,$5,10)
         ON CONFLICT DO NOTHING`,
        [menuIds['Margherita Pizza'], await invId('Tomato'), await invId('Mozzarella Cheese'), await invId('Pizza Dough'), await invId('Basil')]
      );
    }
    if (menuIds['Chicken Caesar Salad']) {
      await client.query(
        `INSERT INTO menu_item_ingredients (menu_item_id, inventory_id, quantity_required) VALUES
         ($1,$2,0.2), ($1,$3,0.15)
         ON CONFLICT DO NOTHING`,
        [menuIds['Chicken Caesar Salad'], await invId('Chicken Breast'), await invId('Lettuce')]
      );
    }
    if (menuIds['Spaghetti Aglio e Olio']) {
      await client.query(
        `INSERT INTO menu_item_ingredients (menu_item_id, inventory_id, quantity_required) VALUES
         ($1,$2,0.18), ($1,$3,0.03)
         ON CONFLICT DO NOTHING`,
        [menuIds['Spaghetti Aglio e Olio'], await invId('Spaghetti'), await invId('Olive Oil')]
      );
    }

    await client.query('COMMIT');
    console.log('Seed data inserted successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
