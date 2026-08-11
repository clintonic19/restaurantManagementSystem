# Restaurant Management System

A full-stack application for running day-to-day restaurant operations. It provides a React admin dashboard and an Express API for managing menu items, tables, reservations, orders, stock, reports, and staff accounts.

## Features

- JWT-based authentication and role-aware access for administrators and staff.
- Menu and recipe management, linking dishes to the inventory ingredients they consume.
- Restaurant table availability and capacity management.
- Reservations with table-capacity and scheduling checks.
- Dine-in, takeaway, and delivery order workflows.
- Automatic inventory deduction and transaction logging when orders are placed.
- Inventory restocking, adjustments, low-stock alerts, and audit history.
- Dashboard, sales, and stock reports.

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React 19, Vite, React Router, Tailwind CSS, Radix UI |
| Backend | Node.js, Express, JWT, bcrypt, express-validator |
| Database | PostgreSQL via `pg` |

## Project layout

```text
restaurantManagementSystem/
├── backend/                         # Express REST API
│   ├── DbSchema.sql                  # PostgreSQL tables, indexes, and trigger
│   ├── package.json                  # API scripts and dependencies
│   ├── src/
│   │   ├── server.js                 # App setup and API entry point
│   │   ├── configs/seed.js           # Optional sample tables, stock, menu, recipes
│   │   ├── controllers/              # Request and business-logic handlers
│   │   ├── database/db.js            # PostgreSQL pool configuration
│   │   ├── middlewares/              # Authentication and error handling
│   │   ├── routes/                   # Route modules mounted under /api
│   │   └── utils/                    # Async, API error, and password helpers
│   └── README.md                     # Backend-focused documentation
├── frontend/                         # Vite + React dashboard
│   ├── public/                       # Static icons and favicon
│   ├── src/
│   │   ├── components/               # Layout, guards, shared UI, UI primitives
│   │   ├── context/AuthContext.jsx   # Client-side authentication state
│   │   ├── lib/                      # API, formatting, and utility functions
│   │   ├── pages/                    # Dashboard and feature pages
│   │   ├── App.jsx                   # Application routes
│   │   ├── main.jsx                  # React entry point
│   │   └── index.css                 # Global styles
│   ├── vite.config.js                # Vite config and /api development proxy
│   └── package.json                  # Dashboard scripts and dependencies
└── README.md                         # This guide
```

## Prerequisites

- Node.js 18 or later
- npm
- PostgreSQL 13 or later

## Getting started

1. Create a PostgreSQL database (for example, `restaurant_db`).

2. Apply the schema from the project root:

   ```bash
   psql -U postgres -d restaurant_db -f backend/DbSchema.sql
   ```

3. Create `backend/.env` with your connection settings:

   ```env
   DATABASE_URI=postgresql://<user>:<password>@<host>:5432/restaurant_db
   PORT=3000
   JWT_SECRET=replace-with-a-long-random-secret
   JWT_EXPIRES_IN=8h
   ```

   The current database configuration uses SSL, so ensure your PostgreSQL instance accepts the configured SSL connection.

4. Install and run the API:

   ```bash
   cd backend
   npm install
   npm run dev
   ```

   The API starts on `http://localhost:3000` by default. Verify it with `GET /health`.

5. In another terminal, install and run the dashboard:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`. During development, Vite forwards `/api` calls to `http://localhost:3000`.

6. Optionally load sample restaurant data after the schema is applied:

   ```bash
   cd backend
   node src/configs/seed.js
   ```

## Available commands

| Directory | Command | Purpose |
| --- | --- | --- |
| `backend` | `npm run dev` | Start the API with Nodemon |
| `backend` | `npm start` | Start the API with Node.js |
| `frontend` | `npm run dev` | Start the Vite development server |
| `frontend` | `npm run build` | Produce a production frontend build |
| `frontend` | `npm run preview` | Preview the production build |
| `frontend` | `npm run lint` | Run Oxlint |

## API overview

All API routes are prefixed with `/api`.

| Module | Base route | Highlights |
| --- | --- | --- |
| Authentication | `/auth` | Login, logout, and admin-managed users |
| Menu | `/menus` | Browse menu items, create/update/remove items, set ingredients |
| Tables | `/tables` | List tables, find available tables, manage capacity and status |
| Reservations | `/reservations` | Create bookings and update reservation status |
| Orders | `/orders` | Create orders, view orders, advance status, delete orders |
| Inventory | `/inventory` | Stock management, restocking, adjustments, transaction history |
| Reports | `/reports` | Dashboard metrics, sales, and stock-alert reports |

Protected endpoints expect a bearer token:

```http
Authorization: Bearer <token>
```

Log in with:

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "your-user",
  "password": "your-password"
}
```

## Frontend pages

The dashboard includes pages for Login, Dashboard, Orders, Reservations, Tables, Menu, Inventory, Reports, Staff, Customers, and Users. Route guards restrict access based on the current user role.

## Database model

The schema defines the following core tables:

- `admin_users` — dashboard accounts and roles.
- `restaurant_tables` — table number, capacity, and occupancy status.
- `menu_items` and `menu_item_ingredients` — menu catalog and recipes.
- `inventory` and `inventory_transactions` — stock levels and stock-change audit trail.
- `reservations` — guest bookings and reservation lifecycle.
- `orders` and `order_items` — customer orders and their line items.

See [backend/DbSchema.sql](backend/DbSchema.sql) for exact columns, constraints, indexes, and the order timestamp trigger.

## Notes for contributors

- Keep secrets in `backend/.env`; do not commit credentials or JWT secrets.
- The frontend API wrapper is at `frontend/src/lib/api.js` and uses the Vite proxy in development.
- Server routes live in `backend/src/routes`, while request handling belongs in the matching controller module.
- Apply schema changes through `backend/DbSchema.sql` and update this README when the setup or architecture changes.
