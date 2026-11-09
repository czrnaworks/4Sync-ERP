-- =====================================================================
-- 4Sync ERP — database schema (MySQL 8.0.16+ / MariaDB 10.4+ / XAMPP)
-- Built from: GROUP_1_DATABASE_SCHEMA (ERD, Activity No. 4)
-- Columns marked "-- + app" are additions the React app needs that the
-- original ERD does not show.
--
-- Table names are plural to match the PostgreSQL version.
-- Run the whole file once (phpMyAdmin: Import / SQL tab, or MySQL Workbench).
-- NOTE: CHECK constraints are only enforced on MySQL 8.0.16+ and
-- MariaDB 10.2+. Older versions accept them but silently ignore them.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS foursync
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE foursync;

-- ---------------------------------------------------------------------
-- Lookup tables
-- ---------------------------------------------------------------------
CREATE TABLE departments (
  dept_id    INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dept_name  VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE roles (
  role_id    INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  role_name  VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- USER   (Department 1 ── N User,  Role 1 ── N User)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id        INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dept_id        INT NULL,                          -- NULL allowed for admins
  role_id        INT NOT NULL,
  -- _bin collation makes the format check case-sensitive (lowercase only)
  username       VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,             -- never store a plain-text password
  first_name     VARCHAR(50)  NOT NULL,
  last_name      VARCHAR(50)  NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,      -- + app (login, profile)
  avatar_color   VARCHAR(7)   NOT NULL DEFAULT '#2563EB',  -- + app (hex color)
  avatar_url     MEDIUMTEXT NULL,                   -- + app (optional profile photo)
  CONSTRAINT chk_users_username CHECK (username REGEXP '^[a-z0-9._-]{3,30}$'),
  CONSTRAINT fk_users_dept FOREIGN KEY (dept_id) REFERENCES departments (dept_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles (role_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- INVENTORY_ITEM  (1 ── N)  STOCK_UPDATE  (N ── 1)  USER
-- ---------------------------------------------------------------------
CREATE TABLE inventory_items (
  item_id          INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  item_name        VARCHAR(100) NOT NULL,
  quantity         INT NOT NULL DEFAULT 0,
  stock_threshold  INT NOT NULL DEFAULT 0,
  sku              VARCHAR(50)  NOT NULL UNIQUE,                      -- + app
  category         VARCHAR(50)  NOT NULL,                             -- + app
  unit             VARCHAR(20)  NOT NULL DEFAULT 'pcs',               -- + app
  cost_per_unit    DECIMAL(12,2) NOT NULL DEFAULT 0,                  -- + app
  CONSTRAINT chk_items_quantity  CHECK (quantity >= 0),
  CONSTRAINT chk_items_threshold CHECK (stock_threshold >= 0),
  CONSTRAINT chk_items_cost      CHECK (cost_per_unit >= 0)
) ENGINE=InnoDB;

CREATE TABLE stock_updates (
  update_id    INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  item_id      INT NOT NULL,
  recorded_by  INT NOT NULL,
  update_type  VARCHAR(10) NOT NULL,
  quantity     INT NOT NULL,
  update_date  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note         TEXT NULL,                                             -- + app
  CONSTRAINT chk_stock_type CHECK (update_type IN ('in', 'out')),
  CONSTRAINT chk_stock_qty  CHECK (quantity > 0),
  CONSTRAINT fk_stock_item FOREIGN KEY (item_id) REFERENCES inventory_items (item_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_stock_user FOREIGN KEY (recorded_by) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CAMPAIGN  (1 ── N)  LEAD
-- ---------------------------------------------------------------------
CREATE TABLE campaigns (
  camp_id     INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  camp_name   VARCHAR(100) NOT NULL,
  camp_desc   TEXT NULL,
  date_start  DATE NULL,
  date_end    DATE NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'draft',
  budget      DECIMAL(12,2) NOT NULL DEFAULT 0,                       -- + app
  spent       DECIMAL(12,2) NOT NULL DEFAULT 0,                       -- + app
  channel     VARCHAR(50) NULL,                                       -- + app
  CONSTRAINT chk_camp_status CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  CONSTRAINT chk_camp_money  CHECK (budget >= 0 AND spent >= 0),
  CONSTRAINT chk_camp_dates  CHECK (date_end IS NULL OR date_start IS NULL OR date_end >= date_start)
) ENGINE=InnoDB;

-- The app's lead "email" is stored in contact_info (no separate column).
CREATE TABLE leads (
  lead_id       INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  camp_id       INT NOT NULL,
  lead_name     VARCHAR(100) NOT NULL,
  contact_info  VARCHAR(150) NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'new',
  deal_value    DECIMAL(12,2) NULL,
  converted_by  INT NULL,
  date_created  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  company       VARCHAR(100) NULL,                                    -- + app
  CONSTRAINT chk_leads_status CHECK (status IN ('new', 'contacted', 'converted')),
  CONSTRAINT chk_leads_value  CHECK (deal_value IS NULL OR deal_value >= 0),
  CONSTRAINT fk_leads_campaign FOREIGN KEY (camp_id) REFERENCES campaigns (camp_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_leads_user FOREIGN KEY (converted_by) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- BUDGET_REQUEST
--   Department 1 ── N request (submits)
--   User requested_by / approved_by (reviews/requests)
--   item_id and camp_id are OPTIONAL (restocks / funds)
--
-- Rule enforced by the app (MySQL does not allow a CHECK on a column
-- that has ON DELETE SET NULL): a request whose status is not 'pending'
-- must have approved_by filled in.
-- ---------------------------------------------------------------------
CREATE TABLE budget_requests (
  req_id          INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dept_id         INT NOT NULL,
  requested_by    INT NOT NULL,
  approved_by     INT NULL,                                -- NULL until reviewed
  item_id         INT NULL,
  camp_id         INT NULL,
  purpose         VARCHAR(150) NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  date_requested  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  description     TEXT NULL,                               -- + app
  CONSTRAINT chk_budget_amount CHECK (amount > 0),
  CONSTRAINT chk_budget_status CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT fk_budget_dept FOREIGN KEY (dept_id) REFERENCES departments (dept_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_budget_requested_by FOREIGN KEY (requested_by) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_budget_approved_by FOREIGN KEY (approved_by) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_budget_item FOREIGN KEY (item_id) REFERENCES inventory_items (item_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_budget_campaign FOREIGN KEY (camp_id) REFERENCES campaigns (camp_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- TRANSACTION
--   created_by: User 1 ── N transactions
--   source + source_reference_id point at the budget request or lead
--   that generated it (0..1 per source), or 'manual' when entered by hand.
--   (No real foreign key on source_reference_id: it can point at two tables.)
-- ---------------------------------------------------------------------
CREATE TABLE transactions (
  trans_id             INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  created_by           INT NOT NULL,
  type                 VARCHAR(10)   NOT NULL,
  amount               DECIMAL(12,2) NOT NULL,
  description          TEXT NULL,
  source               VARCHAR(20)   NOT NULL DEFAULT 'manual',
  source_reference_id  INT NULL,                  -- req_id or lead_id depending on source
  trans_date           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  category             VARCHAR(50)   NOT NULL DEFAULT 'General',      -- + app
  dept_id              INT NULL,                                      -- + app
  status               VARCHAR(20)   NOT NULL DEFAULT 'completed',    -- + app
  CONSTRAINT chk_trans_type   CHECK (type IN ('income', 'expense')),
  CONSTRAINT chk_trans_amount CHECK (amount > 0),
  CONSTRAINT chk_trans_source CHECK (source IN ('manual', 'budget_request', 'lead')),
  CONSTRAINT chk_trans_status CHECK (status IN ('completed', 'pending')),
  CONSTRAINT chk_trans_ref    CHECK ((source = 'manual') = (source_reference_id IS NULL)),
  -- a given budget request / lead can generate at most one transaction
  CONSTRAINT uq_trans_source UNIQUE (source, source_reference_id),
  CONSTRAINT fk_trans_user FOREIGN KEY (created_by) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_trans_dept FOREIGN KEY (dept_id) REFERENCES departments (dept_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- NOTIFICATIONS  (+ app — not in the original ERD)
-- Each notification belongs to ONE department. Staff only see rows where
-- dept_id = their own department; admins (users.dept_id IS NULL) see all.
-- To notify several departments, insert one row per department.
--
--   Staff:  SELECT * FROM notifications WHERE dept_id = <their dept_id>;
--   Admin:  SELECT * FROM notifications;
--
-- Read/unread is tracked per user in notification_reads, so one person
-- marking a notification as read does not clear it for their teammates.
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  notif_id    INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  dept_id     INT NOT NULL,
  type        VARCHAR(10) NOT NULL,
  message     TEXT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_notif_type CHECK (type IN ('budget', 'stock', 'lead', 'system')),
  CONSTRAINT fk_notif_dept FOREIGN KEY (dept_id) REFERENCES departments (dept_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- A row here means "this user has read this notification".
CREATE TABLE notification_reads (
  notif_id  INT NOT NULL,
  user_id   INT NOT NULL,
  read_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notif_id, user_id),
  CONSTRAINT fk_reads_notif FOREIGN KEY (notif_id) REFERENCES notifications (notif_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_reads_user FOREIGN KEY (user_id) REFERENCES users (user_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Extra indexes. MySQL already creates an index for every foreign key,
-- so only columns that are searched or sorted without a key need one.
-- ---------------------------------------------------------------------
CREATE INDEX idx_budget_status       ON budget_requests (status);
CREATE INDEX idx_transactions_date   ON transactions (trans_date);
CREATE INDEX idx_notifications_dept  ON notifications (dept_id, created_at);

-- ---------------------------------------------------------------------
-- Reference data (NOT demo data): the app cannot work without these.
-- ---------------------------------------------------------------------
INSERT INTO departments (dept_name) VALUES
  ('Finance'), ('Inventory'), ('Marketing'), ('Accounting');

INSERT INTO roles (role_name) VALUES
  ('admin'), ('finance_staff'), ('inventory_staff'),
  ('marketing_staff'), ('accounting_staff');

-- ---------------------------------------------------------------------
-- To start over (drops everything, including your data):
--   SET FOREIGN_KEY_CHECKS = 0;
--   DROP TABLE IF EXISTS notification_reads, notifications, transactions,
--     budget_requests, leads, campaigns, stock_updates, inventory_items,
--     users, roles, departments;
--   SET FOREIGN_KEY_CHECKS = 1;
-- ---------------------------------------------------------------------
