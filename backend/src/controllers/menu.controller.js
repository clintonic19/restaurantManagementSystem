// const { query } = require('../config/db');
// const asyncHandler = require('../utils/asyncHandler');
// const ApiError = require('../utils/ApiError');

import ApiError from "../utils/ApiError.utils.js";
import asyncHandler from "../utils/Async.utils.js";
import {pool}  from '../database/db.js'

// GET /api/menu?category=&available=true
export const getMenu = asyncHandler(async (req, res) => {

  const { category, available } = req.query;
  const conditions = [];
  const params = []; 

  if (category) {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }
  if (available !== undefined) {
    params.push(available === 'true');
    conditions.push(`is_available = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await pool.query({
    text: `SELECT * FROM menu_items ${where} ORDER BY category, name`,
}, params);

  res.json({ success: true, count: rows.length, data: rows });


});



// GET /api/menu/:id
export const getMenuItem = asyncHandler(async (req, res) => {
 const {id} = req.params
//   const { rows } = await pool.query('SELECT * FROM menu_items WHERE id = $1', [req.params.id]); 
  const { rows } = await pool.query({ text: `SELECT * FROM menu_items WHERE id = $1`,  values: [id] }); 

  if (!rows[0]) throw new ApiError(404, 'Menu item not found');

  const ingredients = await pool.query(
    `SELECT mi.inventory_id, inv.item_name, mi.quantity_required, inv.unit
     FROM menu_item_ingredients mi
     JOIN inventory inv ON inv.id = mi.inventory_id
     WHERE mi.menu_item_id = $1`,
    [req.params.id]
  );

  res.json({ success: true, data: { ...rows[0], ingredients: ingredients.rows } });
});


// POST /api/menu
export const createMenuItem = asyncHandler(async (req, res) => {
  const { name, description, category, price, is_available = true, ingredients = [] } = req.body;

  if (!name || price === undefined) throw new ApiError(400, 'name and price are required');

  const { rows } = await pool.query({
    text: `INSERT INTO menu_items (name, description, category, price, is_available)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    values: [name, description || null, category || 'general', price, is_available]
  });
  
  const menuItem = rows[0];

  // Optionally attach a recipe (ingredients consumed from inventory per unit sold)
  for (const ing of ingredients) {
    await pool.query(
      `INSERT INTO menu_item_ingredients (menu_item_id, inventory_id, quantity_required)
       VALUES ($1, $2, $3)`,
      [menuItem.id, ing.inventory_id, ing.quantity_required]
    );
  }

  res.status(201).json({ success: true, message: "Menu Item Created Successfully", data: menuItem });
});

// PUT /api/menu/:id
export const updateMenuItem = asyncHandler(async (req, res) => {
  const { name, description, category, price, is_available } = req.body;
  const { rows } = await pool.query({
    text: `UPDATE menu_items SET
       name = COALESCE($1, name),
       description = COALESCE($2, description),
       category = COALESCE($3, category),
       price = COALESCE($4, price),
       is_available = COALESCE($5, is_available)
     WHERE id = $6 RETURNING *`,
    values: [name, description, category, price, is_available, req.params.id]
  });
  if (!rows[0]) throw new ApiError(404, 'Menu item not found');
  res.json({ success: true, message: "Update Successfully", data: rows[0] });
});

// DELETE /api/menu/:id
export const deleteMenuItem = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('DELETE FROM menu_items WHERE id = $1 RETURNING id', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Menu item not found');
  res.json({ success: true, message: 'Menu item deleted' });
});

// PUT /api/menu/:id/ingredients - replace recipe for a menu item
export const setIngredients = asyncHandler(async (req, res) => {
  const { ingredients } = req.body; // [{ inventory_id, quantity_required }]

  if (!Array.isArray(ingredients)) throw new ApiError(400, 'ingredients must be an array');

  const menuCheck = await pool.query('SELECT id FROM menu_items WHERE id = $1', [req.params.id]);

  if (!menuCheck.rows[0]) throw new ApiError(404, 'Menu item not found');

  await pool.query('DELETE FROM menu_item_ingredients WHERE menu_item_id = $1', [req.params.id]);

  for (const ing of ingredients) {
    await pool.query(
      `INSERT INTO menu_item_ingredients (menu_item_id, inventory_id, quantity_required)
       VALUES ($1, $2, $3)`,
      [req.params.id, ing.inventory_id, ing.quantity_required]
    );
  }

  res.json({ success: true, message: 'Recipe updated' });
});

export default { getMenu, getMenuItem, createMenuItem, updateMenuItem, deleteMenuItem, setIngredients };