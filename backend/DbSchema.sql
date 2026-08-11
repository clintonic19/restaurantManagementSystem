-- =====================================================================
-- Restaurant Management System - PostgreSQL Schema
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- for gen_random_uuid if ever needed

-- ---------------------------------------------------------------------
-- ADMIN USERS (admin panel access)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
    id             SERIAL PRIMARY KEY,
    username       VARCHAR(50) UNIQUE NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    role           VARCHAR(20) NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- TABLES (restaurant physical tables)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS restaurant_tables (
    id             SERIAL PRIMARY KEY,
    table_number   VARCHAR(10) UNIQUE NOT NULL,
    capacity       INT NOT NULL CHECK (capacity > 0),
    status         VARCHAR(20) NOT NULL DEFAULT 'available'
                   CHECK (status IN ('available', 'occupied', 'reserved', 'unavailable')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------
-- INVENTORY (raw stock items, e.g. "Tomato", "Cheese", "Chicken Breast")
-- ----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory (
    id              SERIAL PRIMARY KEY,
    item_name       VARCHAR(100) UNIQUE NOT NULL,
    unit            VARCHAR(20) NOT NULL,          -- e.g. kg, g, l, pcs
    quantity        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    reorder_level   NUMERIC(12,2) NOT NULL DEFAULT 0, -- threshold to trigger low-stock alert
    unit_cost       NUMERIC(12,2) DEFAULT 0,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- MENU ITEMS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS menu_items (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    description    TEXT,
    category       VARCHAR(50) NOT NULL DEFAULT 'general',
    price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    is_available   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Recipe / Bill-of-materials: which inventory items (and how much) a menu item consumes.
-- This is what allows automatic inventory deduction when an order is placed.

CREATE TABLE IF NOT EXISTS menu_item_ingredients (
    id                SERIAL PRIMARY KEY,
    menu_item_id      INT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    inventory_id      INT NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
    quantity_required NUMERIC(12,2) NOT NULL CHECK (quantity_required > 0),
    UNIQUE (menu_item_id, inventory_id)
);

-- ---------------------------------------------------------------------
-- RESERVATIONS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reservations (
    id               SERIAL PRIMARY KEY,
    table_id         INT NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
    customer_name    VARCHAR(100) NOT NULL,
    customer_phone   VARCHAR(30) NOT NULL,
    party_size       INT NOT NULL CHECK (party_size > 0),
    reservation_time TIMESTAMPTZ NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 90,
    status           VARCHAR(20) NOT NULL DEFAULT 'confirmed'
                     CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled', 'no_show')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservations_table_time ON reservations(table_id, reservation_time);

-- ---------------------------------------------------------------------
-- ORDERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
    id             SERIAL PRIMARY KEY,
    table_id       INT REFERENCES restaurant_tables(id) ON DELETE SET NULL, -- NULL for takeaway
    order_type     VARCHAR(20) NOT NULL DEFAULT 'dine_in'
                   CHECK (order_type IN ('dine_in', 'takeaway', 'delivery')),
    status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'preparing', 'ready', 'served', 'completed', 'cancelled')),
    customer_name  VARCHAR(100),
    total_amount   NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
    id             SERIAL PRIMARY KEY,
    order_id       INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id   INT NOT NULL REFERENCES menu_items(id),
    quantity       INT NOT NULL CHECK (quantity > 0),
    unit_price     NUMERIC(10,2) NOT NULL,
    subtotal       NUMERIC(12,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- ---------------------------------------------------------------------
-- INVENTORY TRANSACTION LOG (audit trail of stock changes)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id             SERIAL PRIMARY KEY,
    inventory_id   INT NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
    change_amount  NUMERIC(12,2) NOT NULL,   -- negative = deduction, positive = restock
    reason         VARCHAR(100) NOT NULL,    -- e.g. 'order #123', 'manual restock'
    order_id       INT REFERENCES orders(id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Auto-update `updated_at` on orders
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();