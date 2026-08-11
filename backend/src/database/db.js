import dotenv from 'dotenv';
dotenv.config();
import  { Pool }  from 'pg';

export const pool = new Pool({
    connectionString: process.env.DATABASE_URI, // Use DATABASE_URL for Heroku or other environments
    ssl: {
        rejectUnauthorized: true, // For development purposes, set to true in production
    }, 
})

// export a function to connect to the database
export const connectDB = async () => {
  try {

    await pool.connect();
    console.log("✅ Database connected successfully");

  } catch (err) {

    console.error(" ❌ Database connection error:", err.stack);
    process.exit(1);
  }
};


// const { Pool } = require('pg');
// require('dotenv').config();

// // Supports either a single DATABASE_URL or individual PG* env vars.
// const pool = process.env.DATABASE_URL
//   ? new Pool({ connectionString: process.env.DATABASE_URL })
//   : new Pool({
//       host: process.env.PGHOST || 'localhost',
//       port: Number(process.env.PGPORT) || 5432,
//       database: process.env.PGDATABASE || 'restaurant_db',
//       user: process.env.PGUSER || 'postgres',
//       password: process.env.PGPASSWORD || 'postgres',
//     });

// pool.on('error', (err) => {
//   console.error('Unexpected error on idle PostgreSQL client', err);
//   process.exit(1);
// });

// /**
//  * Run a query using the pool directly (auto-releases connection).
//  */
// const query = (text, params) => pool.query(text, params);

// /**
//  * Get a dedicated client for multi-statement transactions.
//  * Caller MUST call client.release() when done.
//  */
export const getClient = () => pool.connect();

// module.exports = { pool, query, getClient };

export default { pool, getClient};