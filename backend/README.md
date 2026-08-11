# Restaurant Management System

A full-stack restaurant management system:
- **Backend** — Express.js + PostgreSQL API covering orders, tables, reservations, inventory, and
  reporting for a restaurant.
- **Frontend** — Vite + React admin panel (in `frontend/`) wired to the backend API.

## Features

- **Menu management** — CRUD for menu items, each with an optional "recipe" (ingredients + quantities
  consumed from inventory).
- **Table management** — track table status (`available`, `occupied`, `reserved`, `unavailable`) and
  find tables free for a given party size.
- **Reservations** — book a table with automatic overlap/conflict checking and capacity validation.
- **Orders** — place dine-in/takeaway/delivery orders. Order processing automatically:
  1. Checks the table isn't unavailable (dine-in).
  2. Validates menu items exist and are available.
  3. Checks there's enough raw inventory stock to cover every ingredient needed.
  4. Persists the order + line items and computes the total.
  5. **Deducts inventory automatically** based on each menu item's recipe, logging every change to
     `inventory_transactions` for a full audit trail.
  6. Marks the table `occupied`.
  All of this runs inside a single DB transaction, so a failure at any step rolls everything back —
  no half-completed orders or partial stock deductions.
- **Inventory** — stock levels, restocking, manual adjustments (e.g. waste/spoilage), and low-stock
  alerts (`quantity <= reorder_level`).
- **Reporting** — daily sales summary, sales over a date range, top-selling items, stock alerts, and
  an admin dashboard overview.
- **Admin panel access** — JWT-based auth with `admin`, `staff` and `user` roles guarding write/management
  endpoints.

## Tech Stack

- Node.js + Express.js
- PostgreSQL (via `pg`, raw parameterized SQL — no ORM, so the schema and queries are fully visible
  and easy to adapt)
- JWT (`jsonwebtoken`) + `bcryptjs` for admin auth

## Project Structure

```
restaurant-management/
├── backend/                   # Express API (see src/ structure below)
├── frontend/                  # Vite + React admin panel
├── DbSchema.sql               # Full database schema
└── README.md
```

Backend detail:

```
backend/
├── src/
│   ├── config/
│   │   └── seed.js                 # Optional sample data (tables/menu/inventory)                
│   ├── database/
│   │   ├── db.js                  # PostgreSQL connection pool                              
│   ├── middleware/
│   │   ├── auth.middleware.js               # JWT authenticate + role-based authorize
│   │   └── errorHandler.middleware.js       # Central error handling (incl. Postgres error codes)
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── menu.controller.js
│   │   ├── table.controller.js
│   │   ├── reservation.controller.js
│   │   ├── order.controller.js    # Order processing + inventory auto-deduction
│   │   ├── inventory.controller.js
│   │   └── report.controller.js
│   ├── routes/                   # main routes and other router per resource, mounted in server.js
│   ├── utils/
│   │   ├── asyncHandler.js
│   │   └── ApiError.js                  
│   └── server.js                 # Entry point # Express app + middleware + route mounting
├── .env
├── package.json
└── DbSchema.sql                   # Full database schema
```

Frontend detail:

```
frontend/
├── index.html
├── vite.config.js             # Dev server on :5173, proxies /api -> backend
├── package.json
└── src/
    ├── main.jsx               # Entry point (router + auth provider)
    ├── App.jsx                # Route table
    ├── index.css              # Global styles
    ├── api/client.js          # Fetch wrapper (JWT from localStorage, error handling)
    ├── context/AuthContext.jsx
    ├── components/            # Layout, protected routes, shared UI
    └── pages/                 # Login, Dashboard, Menu, Tables, Reservations, Orders, Inventory, Reports
```

## Database Schema (overview)

| Table                     | Purpose                                                             |
|---------------------------|-----------------------------------------------------------------------|
| `admin_users`             | Login accounts for the admin panel (`admin`, `staff` / `user` roles)  |
| `restaurant_tables`       | Physical tables, capacity, live status                                |
| `menu_items`              | Dishes/drinks with price, category, availability                      |
| `menu_item_ingredients`   | Recipe: how much of each inventory item a menu item consumes          |
| `inventory`               | Raw stock items, quantity on hand, reorder threshold                  |
| `inventory_transactions`  | Audit log of every stock change (order deduction, restock, adjust)    |
| `reservations`            | Table bookings with time window + status lifecycle                    |
| `orders`                  | Orders (dine-in/takeaway/delivery) with status lifecycle              |
| `order_items`             | Line items per order                                                  |

See `/DbSchema.sql` for full column definitions, constraints, and indexes.

## Setup

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 13+ running locally or remotely

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment
```bash
cp .env.example .env
# edit .env with your PostgreSQL credentials and a strong JWT_SECRET
```

### 4. Create the database
```bash
createdb restaurant_db
# or: psql -U postgres -c "CREATE DATABASE restaurant_db;"
```

### 5. Initialize schema + default admin user
```bash
npm run db:init
```
This creates all tables and a default admin account using `ADMIN_USERNAME` / `ADMIN_PASSWORD` from
`.env` (defaults to `admin` / `admin123` — **change this immediately** in production).

### 6. (Optional) Load sample data
```bash
node src/config/seed.js
```
Adds sample tables, inventory items, and menu items with recipes wired up, so you can test order
placement and automatic inventory deduction right away.

### 7. Start the server
```bash
npm run dev    # with nodemon (auto-restart)
# or
npm start
```
The API runs at `http://localhost:3000` by default (see `.env` → `PORT`). Check `GET /health` to confirm it's up.

### 8. Start the frontend (Vite + React)
```bash
cd frontend
npm install
npm run dev
```
The admin panel runs at `http://localhost:5173`. The Vite dev server proxies `/api` requests to the
backend (backend port is configurable via `BACKEND_PORT` in `frontend/vite.config.js`).

Pages: **Dashboard, Orders, Reservations, Tables, Menu, Inventory, Reports**. Log in with an
`admin`/`staff` account. Reports, Inventory, and order/report management require an authenticated
`admin` or `staff` role; menu management requires `admin`.

## Authentication

Get a token:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```
Use it on protected routes:
```bash
curl http://localhost:5000/api/reports/dashboard \
  -H "Authorization: Bearer <token>"
```

## API Reference

### Auth
| Method | Endpoint             | Auth        | Description               |
|--------|-----------------------|-------------|----------------------------|
| POST   | `/api/auth/login`     | Public      | Log in, returns JWT        |
| POST   | `/api/auth/register`  | Admin only  | Create a staff/admin user  |

### Menu
| Method | Endpoint                       | Auth          | Description                         |
|--------|---------------------------------|---------------|---------------------------------------|
| GET    | `/api/menu?category=&available=`| Public        | List menu items (filterable)          |
| GET    | `/api/menu/:id`                 | Public        | Get one item + its recipe             |
| POST   | `/api/menu`                     | Admin/Staff   | Create item (optionally with recipe)  |
| PUT    | `/api/menu/:id`                 | Admin/Staff   | Update item                           |
| DELETE | `/api/menu/:id`                 | Admin         | Delete item                           |
| PUT    | `/api/menu/:id/ingredients`     | Admin/Staff   | Replace an item's recipe              |

### Tables
| Method | Endpoint                            | Auth          | Description                         |
|--------|---------------------------------------|---------------|----------------------------------------|
| GET    | `/api/tables?status=`                 | Public        | List tables (filter by status)         |
| GET    | `/api/tables/available?party_size=`   | Public        | Tables free for a given party size     |
| GET    | `/api/tables/:id`                     | Public        | Get one table                          |
| POST   | `/api/tables`                         | Admin/Staff   | Create a table                         |
| PUT    | `/api/tables/:id`                     | Admin/Staff   | Update capacity/status                 |
| DELETE | `/api/tables/:id`                     | Admin         | Delete a table                         |

### Reservations
| Method | Endpoint                          | Auth          | Description                              |
|--------|-------------------------------------|---------------|---------------------------------------------|
| GET    | `/api/reservations?date=&status=`   | Public        | List reservations                           |
| GET    | `/api/reservations/:id`             | Public        | Get one reservation                         |
| POST   | `/api/reservations`                 | Public        | Book a table (checks capacity + overlaps)   |
| PUT    | `/api/reservations/:id/status`      | Admin/Staff   | Update status (seated/completed/cancelled…) |
| DELETE | `/api/reservations/:id`             | Admin/Staff   | Delete a reservation                        |

### Orders
| Method | Endpoint                     | Auth          | Description                                        |
|--------|--------------------------------|---------------|------------------------------------------------------|
| GET    | `/api/orders?status=&table_id=&date=` | Admin/Staff | List orders                                      |
| GET    | `/api/orders/:id`             | Admin/Staff   | Get order + line items                              |
| POST   | `/api/orders`                 | Public        | Place an order (validates stock, deducts inventory)  |
| PUT    | `/api/orders/:id/status`      | Admin/Staff   | Advance order status; frees table when closed        |
| DELETE | `/api/orders/:id`             | Admin         | Hard-delete an order                                 |

Example order request:
```json
POST /api/orders
{
  "table_id": 3,
  "order_type": "dine_in",
  "customer_name": "Jane Doe",
  "items": [
    { "menu_item_id": 1, "quantity": 2 },
    { "menu_item_id": 3, "quantity": 1 }
  ]
}
```

### Inventory (Admin/Staff only)
| Method | Endpoint                         | Description                          |
|--------|-------------------------------------|---------------------------------------|
| GET    | `/api/inventory?low_stock=true`     | List stock (optionally low-stock only)|
| GET    | `/api/inventory/:id`                | Get one item                          |
| GET    | `/api/inventory/:id/transactions`   | Audit trail for an item               |
| POST   | `/api/inventory`                    | Create a stock item                   |
| PUT    | `/api/inventory/:id`                | Update metadata (not quantity)        |
| POST   | `/api/inventory/:id/restock`        | Add stock (`{ quantity }`)            |
| POST   | `/api/inventory/:id/adjust`         | Adjust stock +/- (e.g. waste)         |
| DELETE | `/api/inventory/:id`                | Delete (admin only)                   |

### Reports (Admin/Staff only)
| Method | Endpoint                                    | Description                        |
|--------|-----------------------------------------------|--------------------------------------|
| GET    | `/api/reports/dashboard`                      | Quick overview for the admin panel   |
| GET    | `/api/reports/sales/daily?date=`              | Daily sales summary + top items      |
| GET    | `/api/reports/sales/range?start=&end=`        | Revenue/order count per day in range |
| GET    | `/api/reports/stock-alerts`                   | Items at/below reorder level         |

## Business Logic Notes

- **Order processing** and **reservation creation** run in explicit PostgreSQL transactions with
  `SELECT ... FOR UPDATE` row locks on tables/inventory/menu rows, preventing race conditions when
  two requests hit the same table or stock item concurrently.
- **Inventory auto-update**: inventory is only deducted at order *placement* time (not on completion),
  based on the `menu_item_ingredients` recipe. Every deduction/restock/adjustment is logged in
  `inventory_transactions` for traceability.
- **Table availability**: a table is "available" for new reservations if its status is `available`
  and it has no confirmed reservation overlapping the requested time window (checked via SQL's
  `OVERLAPS`).
- **Error handling**: Postgres constraint violations (unique/foreign-key/check) are translated into
  clean 400/409 JSON responses rather than raw stack traces.

## Extending This Project

- Add pagination to list endpoints (`LIMIT`/`OFFSET` or keyset pagination) as data grows.
- Add refresh tokens / token revocation if longer admin sessions are needed.
- Add a `payments` table if you need to track split bills, tips, or payment methods.
- Wire up WebSockets (e.g. Socket.IO) to push live order/table status to a kitchen display or
  front-of-house screen.
