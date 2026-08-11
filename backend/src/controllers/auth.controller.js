// import bcrypt from 'bcryptjs';
// import jwt from 'jsonwebtoken';
import { pool } from '../database/db.js';
import asyncHandler from '../utils/Async.utils.js'
import ApiError from '../utils/ApiError.utils.js';
import { comparePassword, generateToken, hashPassword } from '../utils/password.encrypt.js';

// POST /api/auth/login
export const login = asyncHandler(async (req, res) => {

    const { username, password } = req.body;

  if (!username || !password) {
    throw new ApiError(400, 'username and password are required');
  }

  const { rows } = await pool.query({
    text: `SELECT * FROM admin_users WHERE username = $1`, 
    values: [username]
});

  const user = rows[0];
  if (!user) throw new ApiError(401, 'Invalid credentials');

  const match = await comparePassword(password, user.password);

  if (!match) throw new ApiError(401, 'Invalid credentials');

  const token = generateToken(user);
  user.password = undefined;

//   const token = jwt.sign(
//     { id: user.id, username: user.username, role: user.role },
//     process.env.JWT_SECRET,
//     { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
//   );

  res.json({
    success: true,
    message: "User logged in successfully",
    // data: { token, user: { id: user.id, username: user.username, role: user.role } },
    data:{
        user: user,
        token: token
    }
  });


});

// GET /api/auth/users (admin-only: list all panel accounts)
// Supports ?role=admin,staff to filter by one or more roles.
export const getUsers = asyncHandler(async (req, res) => {
  const { role } = req.query;
  
  const params = [];

  let where = '';

  if (role) {
    const roles = String(role).split(',').map((r) => r.trim()).filter(Boolean);
    if (roles.length === 0) {
      throw new ApiError(400, 'Invalid role filter');
    }
    params.push(roles);
    where = `WHERE role = ANY($1)`;
  }

  const { rows } = await pool.query(
    `SELECT id, username, role, created_at FROM admin_users ${where} ORDER BY created_at DESC`,
    params
  );

  res.json({ success: true, count: rows.length, data: rows });
});

// PUT /api/auth/users/:id (admin-only: edit an account's username/role/password)
export const updateUser = asyncHandler(async (req, res) => {
  const { username, role, password } = req.body;
  const { id } = req.params;

  const { rows: existing } = await pool.query(
    'SELECT * FROM admin_users WHERE id = $1',
    [id]
  );
  const user = existing[0];
  if (!user) throw new ApiError(404, 'User not found');

  if (role && !['admin', 'staff', 'user'].includes(role)) {
    throw new ApiError(400, 'Role must be "admin", "user" or "staff"');
  }

  // Guard: an admin cannot demote themselves away from the last admin account
  if (role && role !== 'admin' && user.role === 'admin' && Number(req.user.user) === Number(id)) {
    const { rows: admins } = await pool.query(
      `SELECT id FROM admin_users WHERE role = 'admin'`
    );
    if (admins.length === 1) {
      throw new ApiError(409, 'Cannot demote the last admin account');
    }
  }

  let passwordHash = undefined;

  if (password) {
    passwordHash = await hashPassword(password);
    if (!passwordHash) throw new ApiError(500, 'Error hashing password');
  }

  const { rows } = await pool.query(
    `UPDATE admin_users SET
       username = COALESCE($1, username),
       role = COALESCE($2, role),
       password = COALESCE($3, password)
     WHERE id = $4
     RETURNING id, username, role, created_at`,
    [username, role, passwordHash, id]
  );

  res.json({ success: true, message: 'User updated successfully', data: rows[0] });
});

// DELETE /api/auth/users/:id (admin-only: remove an account)
export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (Number(req.user.user) === Number(id)) {
    throw new ApiError(409, 'You cannot delete your own account');
  }

  const { rows: existing } = await pool.query(
    'SELECT * FROM admin_users WHERE id = $1',
    [id]
  );
  const user = existing[0];
  if (!user) throw new ApiError(404, 'User not found');

  if (user.role === 'admin') {
    const { rows: admins } = await pool.query(
      `SELECT id FROM admin_users WHERE role = 'admin'`
    );
    if (admins.length === 1) {
      throw new ApiError(409, 'Cannot delete the last admin account');
    }
  }

  const { rows } = await pool.query(
    'DELETE FROM admin_users WHERE id = $1 RETURNING id',
    [id]
  );

  res.json({ success: true, message: 'User deleted successfully', data: rows[0] });
});

// POST /api/auth/register (admin-only: create staff/admin accounts)
export const register = asyncHandler(async (req, res) => {

  const { username, password, role="user", } = req.body;

  if (!username || !password) {
    throw new ApiError(400, 'username and password are required');
  }

  if (!['admin', 'staff', 'user'].includes(role)) {
    throw new ApiError(400, 'Role must be "admin", "user" or "staff"');
  }

//   const hash = await bcrypt.hash(password, 10);
     //Hashed user password
       const securedPassword = await hashPassword(password);

       if(!securedPassword){
        return res.status(500).json({ 
            status: "false", 
            message: "Error hashing password"
        });
       };

  const { rows } = await pool.query({
    // text: `INSERT INTO admin_users (username, password, role) VALUES ($1, $2, $3) RETURNING id, username, role, created_at`,
    text: `INSERT INTO admin_users (username, password, role) VALUES ($1, $2, $3) RETURNING *`,
    values: [username, securedPassword, role]
});

  const { password: _, ...userData } = rows[0];

  res.status(201).json({ 
    success: true, 
    message: "User Created Successfully",
    // data: rows[0] 
    data: userData
});


});

//logout user controller
export const logout = asyncHandler(async (req, res) => {
        // Clear the JWT token from the client (e.g., by clearing cookies or instructing the client to remove the token)
        res.clearCookie('jwt'); // Clear the cookie named 'jwt' if you are using cookies to store the token
        // Send success response
        res.status(200).json({
            status: "true",
            message: "User logged out successfully"
        });


});

export default { login, register, logout, getUsers, updateUser, deleteUser };