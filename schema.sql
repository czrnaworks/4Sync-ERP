-- =====================================================================
-- 4Sync ERP - database schema (MySQL 8.0.16+ / MariaDB 10.4+ / XAMPP)
-- Built from: GROUP_1_DATABASE_SCHEMA (ERD, Activity No. 4)
-- Columns marked "-- + app" are additions the React app needs that the
-- original ERD does not show.
--
-- Run the whole file once (phpMyAdmin: Import / SQL tab, or MySQL Workbench).
-- Everything after the line "SAMPLE DATA" is the fictional company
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
-- USER   (Department 1 -- N User,  Role 1 -- N User)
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
-- INVENTORY_ITEM  (1 -- N)  STOCK_UPDATE  (N -- 1)  USER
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
-- CAMPAIGN  (1 -- N)  LEAD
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
--   Department 1 -- N request (submits)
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
  purchased_date  DATE NULL,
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
--   created_by: User 1 -- N transactions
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
-- NOTIFICATIONS  (+ app - not in the original ERD)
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

-- Persist each user's notification type preferences.
CREATE TABLE notification_preferences (
  user_id     INT NOT NULL PRIMARY KEY,
  budget      TINYINT(1) NOT NULL DEFAULT 1,
  stock       TINYINT(1) NOT NULL DEFAULT 1,
  lead        TINYINT(1) NOT NULL DEFAULT 1,
  system      TINYINT(1) NOT NULL DEFAULT 0,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_preferences_user FOREIGN KEY (user_id) REFERENCES users (user_id)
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
INSERT INTO departments (dept_id, dept_name) VALUES
  (1, 'Finance'), (2, 'Inventory'), (3, 'Marketing'), (4, 'Accounting');

INSERT INTO roles (role_id, role_name) VALUES
  (1, 'admin'), (2, 'finance_staff'), (3, 'inventory_staff'),
  (4, 'marketing_staff'), (5, 'accounting_staff');

-- =====================================================================
-- SAMPLE DATA - Tidoy Office Systems, Inc. (fictional company)
-- Period: January 1 to November 30, 2026.  Currency: Philippine peso (PHP) - all amounts are in pesos.
-- Every person, company and email address below is made up
-- (.example addresses cannot belong to a real domain).
-- Sample login for every user: password  Tidoy#2026
-- Rows use fixed ids so the foreign keys line up; load into an EMPTY database.
-- =====================================================================

SET NAMES utf8mb4;

-- Users: 1 admin + 2 staff in each of the 4 departments. Password for every account: Tidoy#2026 (stored as a bcrypt hash)
INSERT INTO users (user_id, dept_id, role_id, username, password_hash, first_name, last_name, email, avatar_color) VALUES
  (1, NULL, 1, 'ramon.villanueva', '$2b$12$VIYlKg.nReO7z8O0P5ebCeqRfhf..4vEN/4K4OGxCbVIWjzrg33L.', 'Ramon', 'Villanueva', 'ramon.villanueva@tidoy.example', '#2563EB'),
  (2, 1, 2, 'liza.mendoza', '$2b$12$LUC0bx425ucnpS3yIcg3beMRrrEUfg5e0.dFhsFkDuJoilUxY7qxS', 'Liza', 'Mendoza', 'liza.mendoza@tidoy.example', '#10B981'),
  (3, 1, 2, 'carlo.bautista', '$2b$12$jzNtjeIQ9ifmaQVx8/YD8.jurE34NzdYUd4h50OBTeDCS0StaSZzq', 'Carlo', 'Bautista', 'carlo.bautista@tidoy.example', '#14B8A6'),
  (4, 2, 3, 'joel.navarro', '$2b$12$DttOBs7KQNMLr7Otd7BbSu.YnT.j1/Aeo9AHd9BT.ALvLF1.vrkDO', 'Joel', 'Navarro', 'joel.navarro@tidoy.example', '#F59E0B'),
  (5, 2, 3, 'katrina.salazar', '$2b$12$m6SP8JR3apJXzOE19Cw8nO4YGa2aQHti8BAA37OwPa2UmDo1cCEPa', 'Katrina', 'Salazar', 'katrina.salazar@tidoy.example', '#F97316'),
  (6, 3, 4, 'angela.domingo', '$2b$12$hhElVyCyQIB5j0yDRBlF5OXapSAQvfThNUkXjmCgSd7brKyXdqK8S', 'Angela', 'Domingo', 'angela.domingo@tidoy.example', '#8B5CF6'),
  (7, 3, 4, 'paolo.castillo', '$2b$12$dx60Zaq7uKLtSDjOz541HOEsPd9mrCwPBaA4JUmP7E9yFxPHafjCu', 'Paolo', 'Castillo', 'paolo.castillo@tidoy.example', '#6366F1'),
  (8, 4, 5, 'grace.tan', '$2b$12$5cZYIP.ixTTj75WDvh/YQerQOHiQtsq3ji2aLsU1xBvoV7cgvO5py', 'Grace', 'Tan', 'grace.tan@tidoy.example', '#0EA5E9'),
  (9, 4, 5, 'jessa.aquino', '$2b$12$.K50ZiBGnwIB2F4pjuB2EuoNlfxeKfH2/g8KlqLJBLD6v0U9BB2UC', 'Jessa', 'Aquino', 'jessa.aquino@tidoy.example', '#EF4444');

-- Inventory items. quantity = total of the stock updates below (4 items are under their threshold)
INSERT INTO inventory_items (item_id, item_name, sku, category, unit, cost_per_unit, stock_threshold, quantity) VALUES
  (1, 'USB-C Cable 1m', 'CAB-UC-01', 'Cables', 'pcs', 250.00, 150, 232),
  (2, 'Ethernet Cable Cat6 5m', 'CAB-ETH-5M', 'Cables', 'pcs', 450.00, 60, 95),
  (3, 'HDMI 2.1 Cable 2m', 'CAB-HDMI-2M', 'Cables', 'pcs', 520.00, 40, 58),
  (4, 'Power Adapter 65W', 'PWR-65W-02', 'Power', 'pcs', 1250.00, 50, 42),
  (5, 'Surge Protector 6-Outlet', 'PWR-SRG-06', 'Power', 'pcs', 1050.00, 30, 76),
  (6, 'UPS Battery Backup 650VA', 'PWR-UPS-650', 'Power', 'pcs', 4150.00, 12, 19),
  (7, 'Wireless Keyboard', 'HID-WKB-01', 'Peripherals', 'pcs', 2700.00, 25, 19),
  (8, 'Wireless Mouse', 'HID-WMS-01', 'Peripherals', 'pcs', 1100.00, 30, 68),
  (9, 'Webcam 1080p', 'HID-CAM-1080', 'Peripherals', 'pcs', 2000.00, 15, 31),
  (10, 'USB Headset', 'HID-HDS-USB', 'Peripherals', 'pcs', 1650.00, 20, 52),
  (11, '8-Port Gigabit Switch', 'NET-SW-08', 'Networking', 'pcs', 1750.00, 20, 17),
  (12, 'Wi-Fi 6 Router', 'NET-RTR-W6', 'Networking', 'pcs', 3600.00, 15, 13),
  (13, 'Packing Tape Rolls', 'PKG-TAPE-01', 'Packaging', 'rolls', 70.00, 100, 188),
  (14, 'Anti-static Bags (100pk)', 'PKG-ASB-100', 'Packaging', 'packs', 500.00, 25, 37),
  (15, 'Label Printer Rolls', 'PKG-LBL-01', 'Packaging', 'rolls', 550.00, 20, 52);

-- Stock updates: opening stock, supplier deliveries ('in') and issues ('out')
INSERT INTO stock_updates (update_id, item_id, recorded_by, update_type, quantity, update_date, note) VALUES
  (1, 5, 4, 'in', 100, '2026-01-05 09:10:00', 'Opening stock - annual count'),
  (2, 11, 4, 'in', 70, '2026-01-05 09:10:00', 'Opening stock - annual count'),
  (3, 6, 4, 'in', 40, '2026-01-05 10:35:00', 'Opening stock - annual count'),
  (4, 12, 4, 'in', 50, '2026-01-05 10:35:00', 'Opening stock - annual count'),
  (5, 3, 4, 'in', 120, '2026-01-05 11:05:00', 'Opening stock - annual count'),
  (6, 9, 4, 'in', 60, '2026-01-05 11:05:00', 'Opening stock - annual count'),
  (7, 15, 4, 'in', 60, '2026-01-05 11:05:00', 'Opening stock - annual count'),
  (8, 1, 4, 'in', 400, '2026-01-05 13:20:00', 'Opening stock - annual count'),
  (9, 7, 4, 'in', 60, '2026-01-05 13:20:00', 'Opening stock - annual count'),
  (10, 13, 4, 'in', 400, '2026-01-05 13:20:00', 'Opening stock - annual count'),
  (11, 4, 4, 'in', 150, '2026-01-05 14:25:00', 'Opening stock - annual count'),
  (12, 10, 4, 'in', 80, '2026-01-05 14:25:00', 'Opening stock - annual count'),
  (13, 2, 4, 'in', 200, '2026-01-05 15:45:00', 'Opening stock - annual count'),
  (14, 8, 4, 'in', 120, '2026-01-05 15:45:00', 'Opening stock - annual count'),
  (15, 14, 4, 'in', 80, '2026-01-05 15:45:00', 'Opening stock - annual count'),
  (16, 1, 5, 'out', 120, '2026-02-10 15:45:00', 'Issued to IT dept'),
  (17, 8, 5, 'out', 30, '2026-02-12 11:05:00', 'New employee onboarding kits'),
  (18, 7, 5, 'out', 18, '2026-02-12 15:45:00', 'New employee onboarding kits'),
  (19, 4, 5, 'out', 40, '2026-02-17 09:10:00', 'Replacement units for sales laptops'),
  (20, 7, 4, 'in', 90, '2026-02-20 11:05:00', 'Supplier delivery - PO#2008 (approved restock)'),
  (21, 2, 5, 'out', 60, '2026-02-24 11:05:00', 'Client install - Ocampo Dental Clinic'),
  (22, 3, 5, 'out', 30, '2026-03-04 14:25:00', 'Conference room fit-out'),
  (23, 9, 5, 'out', 20, '2026-03-11 14:25:00', 'Remote-work bundles'),
  (24, 1, 5, 'out', 90, '2026-03-18 11:05:00', 'Onboarding kits - Q1'),
  (25, 6, 5, 'out', 12, '2026-03-30 13:20:00', 'Server closet installs'),
  (26, 15, 5, 'out', 18, '2026-03-31 14:25:00', 'Shipping station restock'),
  (27, 13, 5, 'out', 96, '2026-03-31 15:45:00', 'Weekly fulfilment allocation - Q1'),
  (28, 5, 5, 'out', 25, '2026-04-02 10:35:00', 'Office fit-out kits'),
  (29, 1, 4, 'in', 300, '2026-04-08 14:25:00', 'Supplier delivery - PO#2011'),
  (30, 10, 5, 'out', 24, '2026-04-14 09:10:00', 'Remote-work bundles'),
  (31, 11, 5, 'out', 20, '2026-04-21 10:35:00', 'Networking bundle launch'),
  (32, 12, 5, 'out', 15, '2026-04-22 13:20:00', 'Networking bundle launch'),
  (33, 14, 5, 'out', 22, '2026-04-30 11:05:00', 'Weekly fulfilment allocation'),
  (34, 2, 4, 'in', 120, '2026-05-06 14:25:00', 'Supplier delivery - PO#2014'),
  (35, 4, 5, 'out', 60, '2026-05-19 10:35:00', 'Workstation refresh - Fernandez Tax and Accounting'),
  (36, 8, 4, 'in', 80, '2026-05-20 14:25:00', 'Supplier delivery - PO#2015'),
  (37, 1, 5, 'out', 150, '2026-06-02 09:10:00', 'Kits for networking bundle launch'),
  (38, 3, 4, 'in', 60, '2026-06-10 09:10:00', 'Supplier delivery - PO#2018'),
  (39, 7, 5, 'out', 55, '2026-06-16 14:25:00', 'Workstation refresh'),
  (40, 9, 4, 'in', 40, '2026-06-18 09:10:00', 'Supplier delivery - PO#2020 (approved restock)'),
  (41, 4, 4, 'in', 80, '2026-06-24 13:20:00', 'Supplier delivery - PO#2021'),
  (42, 15, 5, 'out', 16, '2026-06-30 09:10:00', 'Shipping station restock'),
  (43, 13, 5, 'out', 120, '2026-06-30 11:05:00', 'Weekly fulfilment allocation - Q2'),
  (44, 6, 4, 'in', 24, '2026-06-30 15:45:00', 'Supplier delivery - PO#2019 (approved restock)'),
  (45, 15, 4, 'in', 40, '2026-07-02 10:35:00', 'Supplier delivery - PO#2022'),
  (46, 13, 4, 'in', 200, '2026-07-02 14:25:00', 'Supplier delivery - PO#2022'),
  (47, 5, 4, 'in', 60, '2026-07-08 13:20:00', 'Supplier delivery - PO#2024'),
  (48, 14, 4, 'in', 40, '2026-07-08 14:25:00', 'Supplier delivery - PO#2024'),
  (49, 11, 4, 'in', 40, '2026-07-15 13:20:00', 'Supplier delivery - PO#2023'),
  (50, 12, 4, 'in', 30, '2026-07-15 15:45:00', 'Supplier delivery - PO#2023'),
  (51, 2, 5, 'out', 85, '2026-07-22 09:10:00', 'Networking bundle kits'),
  (52, 10, 4, 'in', 50, '2026-07-29 10:35:00', 'Supplier delivery - PO#2025'),
  (53, 8, 5, 'out', 45, '2026-08-11 09:10:00', 'Workstation refresh'),
  (54, 1, 5, 'out', 130, '2026-08-14 10:35:00', 'Weekly fulfilment allocation'),
  (55, 6, 5, 'out', 18, '2026-08-25 11:05:00', 'Client installs'),
  (56, 7, 5, 'out', 40, '2026-09-03 09:10:00', 'Back-to-office orders'),
  (57, 3, 5, 'out', 52, '2026-09-09 10:35:00', 'Client install - Dizon and Partners Law Office'),
  (58, 12, 5, 'out', 22, '2026-09-12 11:05:00', 'Client installs'),
  (59, 11, 5, 'out', 28, '2026-09-12 15:45:00', 'Client installs'),
  (60, 14, 5, 'out', 25, '2026-09-15 09:10:00', 'Weekly fulfilment allocation'),
  (61, 4, 5, 'out', 70, '2026-09-15 15:45:00', 'Laptop deployment - Dizon and Partners Law Office'),
  (62, 5, 5, 'out', 38, '2026-09-21 15:45:00', 'Client installs'),
  (63, 9, 5, 'out', 22, '2026-09-29 10:35:00', 'Remote-work bundles'),
  (64, 13, 5, 'out', 98, '2026-09-30 09:10:00', 'Weekly fulfilment allocation - Q3'),
  (65, 10, 5, 'out', 30, '2026-09-30 13:20:00', 'Back-to-office orders'),
  (66, 15, 5, 'out', 28, '2026-09-30 13:20:00', 'Shipping station restock'),
  (67, 2, 5, 'out', 80, '2026-10-01 10:35:00', 'Client installs - Q4'),
  (68, 6, 5, 'out', 15, '2026-10-12 14:25:00', 'Clinic network upgrades'),
  (69, 14, 5, 'out', 21, '2026-10-15 10:35:00', 'Weekly fulfilment allocation'),
  (70, 5, 5, 'out', 21, '2026-10-18 11:05:00', 'Christmas sale kits'),
  (71, 1, 5, 'out', 98, '2026-10-20 13:20:00', 'Christmas sale kits'),
  (72, 7, 5, 'out', 28, '2026-10-22 10:35:00', 'Christmas sale kits'),
  (73, 8, 5, 'out', 37, '2026-10-22 10:35:00', 'Christmas sale kits'),
  (74, 10, 5, 'out', 24, '2026-10-26 15:45:00', 'Christmas sale kits'),
  (75, 3, 5, 'out', 40, '2026-10-27 13:20:00', 'Christmas sale kits'),
  (76, 11, 5, 'out', 29, '2026-10-29 11:05:00', 'Christmas sale kits'),
  (77, 12, 5, 'out', 16, '2026-10-29 14:25:00', 'Christmas sale kits'),
  (78, 4, 5, 'out', 42, '2026-10-30 11:05:00', 'Christmas sale kits'),
  (79, 13, 5, 'out', 46, '2026-10-31 10:35:00', 'October fulfilment'),
  (80, 9, 5, 'out', 17, '2026-10-31 13:20:00', 'Christmas sale kits'),
  (81, 15, 5, 'out', 24, '2026-10-31 15:45:00', 'Shipping station restock'),
  (82, 15, 4, 'in', 60, '2026-11-12 11:05:00', 'Supplier delivery - PO#2031 (approved restock)'),
  (83, 7, 4, 'in', 80, '2026-11-12 13:20:00', 'Supplier delivery - PO#2031 (approved restock)'),
  (84, 4, 4, 'in', 120, '2026-11-12 14:25:00', 'Supplier delivery - PO#2031 (approved restock)'),
  (85, 1, 4, 'in', 300, '2026-11-12 15:45:00', 'Supplier delivery - PO#2031 (approved restock)'),
  (86, 4, 5, 'out', 96, '2026-11-24 09:10:00', 'Christmas sale kits'),
  (87, 7, 5, 'out', 70, '2026-11-25 15:45:00', 'Christmas sale kits'),
  (88, 12, 5, 'out', 14, '2026-11-26 09:10:00', 'Christmas sale kits'),
  (89, 11, 5, 'out', 16, '2026-11-26 14:25:00', 'Christmas sale kits'),
  (90, 1, 5, 'out', 180, '2026-11-27 11:05:00', 'Christmas sale kits'),
  (91, 8, 5, 'out', 20, '2026-11-27 13:20:00', 'Christmas sale kits'),
  (92, 9, 5, 'out', 10, '2026-11-27 15:45:00', 'Christmas sale kits'),
  (93, 13, 5, 'out', 52, '2026-11-30 13:20:00', 'November fulfilment'),
  (94, 14, 5, 'out', 15, '2026-11-30 13:20:00', 'Weekly fulfilment allocation'),
  (95, 15, 5, 'out', 22, '2026-11-30 14:25:00', 'Shipping station restock');

-- Marketing campaigns. budget = total of the approved funding requests
INSERT INTO campaigns (camp_id, camp_name, camp_desc, date_start, date_end, status, budget, spent, channel) VALUES
  (1, 'Q1 Back-to-Office Promo', 'Email series and landing page offering workstation bundles to returning small-office customers.', '2026-01-15', '2026-03-31', 'completed', 250000.00, 243000.00, 'Email'),
  (2, 'SMB Networking Bundle Launch', 'Launch of the router, switch and cabling bundle with paid search, social ads and demo videos.', '2026-04-01', '2026-12-31', 'active', 830000.00, 550000.00, 'Multi-channel'),
  (3, 'TechExpo Manila 2026', 'Four-day booth at TechExpo Manila to meet clinics, law offices and retailers.', '2026-05-12', '2026-05-15', 'completed', 450000.00, 438000.00, 'Events'),
  (4, 'LinkedIn Lead Gen', 'Sponsored content and outreach to office managers; paused while results are reviewed.', '2026-06-01', '2026-12-15', 'paused', 330000.00, 80000.00, 'Social'),
  (5, 'Automation Webinar Series', 'Monthly webinars on managed services and automated patching for small teams.', '2026-08-05', '2026-12-10', 'active', 200000.00, 110000.00, 'Webinar'),
  (6, 'Christmas Hardware Sale', 'Search ads and email offers on peripherals and power gear for year-end refreshes.', '2026-10-15', '2026-12-31', 'active', 400000.00, 120000.00, 'Search'),
  (7, 'Partner Referral Program', 'Planned referral program with local IT consultants; awaiting budget approval.', '2027-01-15', '2027-04-15', 'draft', 280000.00, 0.00, 'Partners');

-- Leads (8 converted, 5 contacted, 11 new). Converted leads each have an income transaction below
INSERT INTO leads (lead_id, camp_id, lead_name, company, contact_info, status, deal_value, converted_by, date_created) VALUES
  (1, 1, 'Maricel Ocampo', 'Ocampo Dental Clinic', 'maricel.ocampo@ocampodentalclinic.example', 'converted', 550000.00, 7, '2026-01-22 10:00:00'),
  (2, 1, 'Rodel Santos', 'Santos Realty Group', 'rodel.santos@santosrealtygroup.example', 'converted', 690000.00, 6, '2026-02-03 10:00:00'),
  (3, 2, 'Nadine Fernandez', 'Fernandez Tax and Accounting', 'nadine.fernandez@fernandeztaxandaccount.example', 'converted', 1760000.00, 7, '2026-04-18 10:00:00'),
  (4, 3, 'Teresa Lim', 'Bellaluz Bakery', 'teresa.lim@bellaluzbakery.example', 'converted', 360000.00, 6, '2026-05-13 10:00:00'),
  (5, 2, 'Rosalie Dizon', 'Dizon and Partners Law Office', 'rosalie.dizon@dizonandpartnerslawoff.example', 'converted', 1020000.00, 7, '2026-05-14 10:00:00'),
  (6, 3, 'Kevin Uy', 'Uy Family Health Clinic', 'kevin.uy@uyfamilyhealthclinic.example', 'converted', 1230000.00, 6, '2026-05-14 10:00:00'),
  (7, 2, 'Sarah Gonzales', 'Vertex Freight Services', 'sarah.gonzales@vertexfreightservices.example', 'converted', 840000.00, 7, '2026-09-02 10:00:00'),
  (8, 4, 'Lucas Tolentino', 'PrimeFlow Logistics', 'lucas.tolentino@primeflowlogistics.example', 'contacted', NULL, NULL, '2026-06-18 10:00:00'),
  (9, 5, 'Amira Macaraeg', 'Oakline Pediatric Clinic', 'amira.macaraeg@oaklinepediatricclinic.example', 'converted', 420000.00, 6, '2026-08-20 10:00:00'),
  (10, 2, 'Victor Almario', 'Redwood Auto Care', 'victor.almario@redwoodautocare.example', 'contacted', NULL, NULL, '2026-09-14 10:00:00'),
  (11, 6, 'Grace Sison', 'Maple Lane Boutique', 'grace.sison@maplelaneboutique.example', 'contacted', NULL, NULL, '2026-10-20 10:00:00'),
  (12, 5, 'Henry Chua', 'Stonebridge Insurance Agency', 'henry.chua@stonebridgeinsuranceag.example', 'contacted', NULL, NULL, '2026-09-09 10:00:00'),
  (13, 4, 'Isabel Cruz', 'Greenfield Veterinary Clinic', 'isabel.cruz@greenfieldveterinarycl.example', 'new', NULL, NULL, '2026-06-22 10:00:00'),
  (14, 5, 'Owen Magno', 'Blue Harbor Marine Supply', 'owen.magno@blueharbormarinesupply.example', 'new', NULL, NULL, '2026-10-02 10:00:00'),
  (15, 6, 'Lena Fabian', 'Fabian and Daughters CPA', 'lena.fabian@fabiananddaughterscpa.example', 'new', NULL, NULL, '2026-10-26 10:00:00'),
  (16, 6, 'Raj Patel', 'Patel Family Pharmacy', 'raj.patel@patelfamilypharmacy.example', 'new', NULL, NULL, '2026-11-03 10:00:00'),
  (17, 5, 'Chloe Benitez', 'Elmwood Montessori School', 'chloe.benitez@elmwoodmontessorischoo.example', 'new', NULL, NULL, '2026-11-05 10:00:00'),
  (18, 6, 'Diego Morales', 'Sunrise Physical Therapy Center', 'diego.morales@sunrisephysicaltherapy.example', 'new', NULL, NULL, '2026-11-06 10:00:00'),
  (19, 2, 'Fatima Alonto', 'Crescent Dental Care', 'fatima.alonto@crescentdentalcare.example', 'new', NULL, NULL, '2026-11-07 10:00:00'),
  (20, 6, 'Noel Bernardo', 'Ironwood Fitness Gym', 'noel.bernardo@ironwoodfitnessgym.example', 'new', NULL, NULL, '2026-11-08 10:00:00'),
  (21, 6, 'Patricia Gomez', 'Sampaguita Event Services', 'patricia.gomez@sampaguitaeventservice.example', 'new', NULL, NULL, '2026-11-12 10:00:00'),
  (22, 2, 'Benedict Yap', 'Yap Hardware and Construction Supply', 'benedict.yap@yaphardwareandconstruc.example', 'contacted', NULL, NULL, '2026-11-16 10:00:00'),
  (23, 5, 'Michelle Ramos', 'Ramos Learning Center', 'michelle.ramos@ramoslearningcenter.example', 'new', NULL, NULL, '2026-11-19 10:00:00'),
  (24, 6, 'Dante Villar', 'Villar Cargo Forwarders', 'dante.villar@villarcargoforwarders.example', 'new', NULL, NULL, '2026-11-25 10:00:00');

-- Budget requests (15 approved, 2 rejected, 4 pending). approved_by holds the reviewer, also for rejected requests. Each approved request has an expense transaction below
INSERT INTO budget_requests (req_id, dept_id, requested_by, approved_by, item_id, camp_id, purpose, amount, status, date_requested, description) VALUES
  (1, 3, 6, 2, NULL, 1, 'Campaign Funding', 250000.00, 'approved', '2026-01-08 09:00:00', 'Back-to-office email series and landing page'),
  (2, 2, 4, 2, 7, NULL, 'Stock Replenishment', 243000.00, 'approved', '2026-02-02 09:00:00', '90 wireless keyboards for onboarding and workstation refresh stock'),
  (3, 4, 8, 2, NULL, NULL, 'Year-End Audit Fees', 380000.00, 'approved', '2026-03-03 09:00:00', 'External audit and tax filing support for the prior fiscal year'),
  (4, 3, 6, 2, NULL, 2, 'Campaign Funding', 500000.00, 'approved', '2026-03-22 09:00:00', 'Launch phase: paid search, social ads and demo videos'),
  (5, 1, 3, 1, NULL, NULL, 'Office Equipment Refresh', 230000.00, 'approved', '2026-04-08 09:00:00', 'Replacement laptops for the finance and accounting desks'),
  (6, 3, 6, 2, NULL, 3, 'Event Sponsorship', 450000.00, 'approved', '2026-04-15 09:00:00', 'Booth, banners and travel for TechExpo Manila 2026'),
  (7, 3, 6, 2, NULL, 4, 'Campaign Funding', 330000.00, 'approved', '2026-05-27 09:00:00', 'LinkedIn sponsored content and outreach tooling'),
  (8, 2, 4, 2, 6, NULL, 'Stock Replenishment', 179600.00, 'approved', '2026-06-01 09:00:00', '24 UPS units and 40 webcams'),
  (9, 3, 6, 2, NULL, 2, 'Campaign Funding', 330000.00, 'approved', '2026-07-10 09:00:00', 'Second-phase funding for the networking bundle launch'),
  (10, 3, 6, 2, NULL, 5, 'Campaign Funding', 200000.00, 'approved', '2026-07-30 09:00:00', 'Platform, speakers and promotion for the webinar series'),
  (11, 4, 8, 2, NULL, NULL, 'Contract Bookkeeper', 310000.00, 'rejected', '2026-08-04 09:00:00', 'Temporary bookkeeping support during quarter-end close'),
  (12, 2, 4, 2, 11, NULL, 'Bulk Order - Networking Gear', 319000.00, 'rejected', '2026-08-10 09:00:00', '100 switches and 40 routers ahead of the networking bundle push'),
  (13, 2, 4, 2, NULL, NULL, 'Warehouse Shelving', 160000.00, 'approved', '2026-08-16 09:00:00', 'Additional racking for the overflow storage bay'),
  (14, 3, 6, 2, NULL, 6, 'Campaign Funding', 400000.00, 'approved', '2026-10-09 09:00:00', 'Search ads and email offers for the Christmas sale'),
  (15, 3, 6, 2, NULL, NULL, 'Event Sponsorship', 410000.00, 'approved', '2026-10-28 09:00:00', 'Booth and sponsorship package for the regional SMB summit'),
  (16, 2, 4, 2, 4, NULL, 'Stock Replenishment', 474000.00, 'approved', '2026-11-02 09:00:00', 'Restock low SKUs: 120 power adapters, 300 USB-C cables, 80 keyboards, 60 label rolls'),
  (17, 4, 9, 2, NULL, NULL, 'Audit Software Renewal', 180000.00, 'approved', '2026-11-04 09:00:00', 'Annual license renewal for reconciliation and audit tooling'),
  (18, 3, 6, NULL, NULL, 7, 'Campaign Funding', 280000.00, 'pending', '2026-11-06 09:00:00', 'Referral partner onboarding kit and commissions pool'),
  (19, 3, 6, NULL, NULL, 6, 'Campaign Funding', 150000.00, 'pending', '2026-11-20 09:00:00', 'Extra search and email budget for the final push of the Christmas sale'),
  (20, 2, 4, NULL, 4, NULL, 'Stock Replenishment', 706500.00, 'pending', '2026-11-26 09:00:00', 'January restock: 150 power adapters, 100 keyboards, 40 routers, 60 switches'),
  (21, 4, 8, NULL, NULL, NULL, 'Year-End Audit Preparation', 90000.00, 'pending', '2026-11-27 09:00:00', 'Document preparation and confirmation letters for the annual audit');

-- Transactions: monthly operations (manual), plus expenses from approved budget requests and income from converted leads
INSERT INTO transactions (trans_id, created_by, type, amount, description, source, source_reference_id, trans_date, category, dept_id, status) VALUES
  (1, 2, 'expense', 180000.00, 'Office Lease - January', 'manual', NULL, '2026-01-01 09:00:00', 'Operations', 1, 'completed'),
  (2, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - January', 'manual', NULL, '2026-01-03 09:30:00', 'IT', 1, 'completed'),
  (3, 3, 'income', 525000.00, 'Managed Services Retainers - January', 'manual', NULL, '2026-01-05 10:15:00', 'Services', 1, 'completed'),
  (4, 2, 'expense', 250000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 1, '2026-01-12 14:00:00', 'Marketing', 3, 'completed'),
  (5, 2, 'income', 1780000.00, 'Product Sales - January', 'manual', NULL, '2026-01-25 15:30:00', 'Sales', 1, 'completed'),
  (6, 2, 'expense', 2100000.00, 'Payroll - January', 'manual', NULL, '2026-01-28 16:45:00', 'Payroll', 1, 'completed'),
  (7, 2, 'expense', 180000.00, 'Office Lease - February', 'manual', NULL, '2026-02-01 09:00:00', 'Operations', 1, 'completed'),
  (8, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - February', 'manual', NULL, '2026-02-03 09:30:00', 'IT', 1, 'completed'),
  (9, 3, 'income', 525000.00, 'Managed Services Retainers - February', 'manual', NULL, '2026-02-05 10:15:00', 'Services', 1, 'completed'),
  (10, 2, 'expense', 243000.00, 'Budget Approved: Stock Replenishment (Inventory)', 'budget_request', 2, '2026-02-05 14:00:00', 'Equipment', 2, 'completed'),
  (11, 7, 'income', 550000.00, 'Deal Closed: Maricel Ocampo (Ocampo Dental Clinic)', 'lead', 1, '2026-02-19 11:30:00', 'Sales', 3, 'completed'),
  (12, 2, 'income', 1590000.00, 'Product Sales - February', 'manual', NULL, '2026-02-25 15:30:00', 'Sales', 1, 'completed'),
  (13, 2, 'expense', 2100000.00, 'Payroll - February', 'manual', NULL, '2026-02-28 16:45:00', 'Payroll', 1, 'completed'),
  (14, 2, 'expense', 180000.00, 'Office Lease - March', 'manual', NULL, '2026-03-01 09:00:00', 'Operations', 1, 'completed'),
  (15, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - March', 'manual', NULL, '2026-03-03 09:30:00', 'IT', 1, 'completed'),
  (16, 3, 'income', 550000.00, 'Managed Services Retainers - March', 'manual', NULL, '2026-03-05 10:15:00', 'Services', 1, 'completed'),
  (17, 2, 'expense', 380000.00, 'Budget Approved: Year-End Audit Fees (Accounting)', 'budget_request', 3, '2026-03-05 14:00:00', 'Professional Fees', 4, 'completed'),
  (18, 6, 'income', 690000.00, 'Deal Closed: Rodel Santos (Santos Realty Group)', 'lead', 2, '2026-03-12 11:30:00', 'Sales', 3, 'completed'),
  (19, 2, 'expense', 500000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 4, '2026-03-25 14:00:00', 'Marketing', 3, 'completed'),
  (20, 2, 'income', 2030000.00, 'Product Sales - March', 'manual', NULL, '2026-03-25 15:30:00', 'Sales', 1, 'completed'),
  (21, 2, 'expense', 2100000.00, 'Payroll - March', 'manual', NULL, '2026-03-28 16:45:00', 'Payroll', 1, 'completed'),
  (22, 2, 'expense', 180000.00, 'Office Lease - April', 'manual', NULL, '2026-04-01 09:00:00', 'Operations', 1, 'completed'),
  (23, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - April', 'manual', NULL, '2026-04-03 09:30:00', 'IT', 1, 'completed'),
  (24, 3, 'income', 570000.00, 'Managed Services Retainers - April', 'manual', NULL, '2026-04-05 10:15:00', 'Services', 1, 'completed'),
  (25, 1, 'expense', 230000.00, 'Budget Approved: Office Equipment Refresh (Finance)', 'budget_request', 5, '2026-04-13 14:00:00', 'Equipment', 1, 'completed'),
  (26, 2, 'expense', 450000.00, 'Budget Approved: Event Sponsorship (Marketing)', 'budget_request', 6, '2026-04-20 14:00:00', 'Marketing', 3, 'completed'),
  (27, 2, 'income', 1900000.00, 'Product Sales - April', 'manual', NULL, '2026-04-25 15:30:00', 'Sales', 1, 'completed'),
  (28, 2, 'expense', 2100000.00, 'Payroll - April', 'manual', NULL, '2026-04-28 16:45:00', 'Payroll', 1, 'completed'),
  (29, 2, 'expense', 180000.00, 'Office Lease - May', 'manual', NULL, '2026-05-01 09:00:00', 'Operations', 1, 'completed'),
  (30, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - May', 'manual', NULL, '2026-05-03 09:30:00', 'IT', 1, 'completed'),
  (31, 3, 'income', 570000.00, 'Managed Services Retainers - May', 'manual', NULL, '2026-05-05 10:15:00', 'Services', 1, 'completed'),
  (32, 2, 'income', 2170000.00, 'Product Sales - May', 'manual', NULL, '2026-05-25 15:30:00', 'Sales', 1, 'completed'),
  (33, 2, 'expense', 2100000.00, 'Payroll - May', 'manual', NULL, '2026-05-28 16:45:00', 'Payroll', 1, 'completed'),
  (34, 2, 'expense', 330000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 7, '2026-05-30 14:00:00', 'Marketing', 3, 'completed'),
  (35, 2, 'expense', 180000.00, 'Office Lease - June', 'manual', NULL, '2026-06-01 09:00:00', 'Operations', 1, 'completed'),
  (36, 3, 'expense', 130000.00, 'Cloud and Software Subscriptions - June', 'manual', NULL, '2026-06-03 09:30:00', 'IT', 1, 'completed'),
  (37, 2, 'expense', 179600.00, 'Budget Approved: Stock Replenishment (Inventory)', 'budget_request', 8, '2026-06-03 14:00:00', 'Equipment', 2, 'completed'),
  (38, 3, 'income', 610000.00, 'Managed Services Retainers - June', 'manual', NULL, '2026-06-05 10:15:00', 'Services', 1, 'completed'),
  (39, 7, 'income', 1760000.00, 'Deal Closed: Nadine Fernandez (Fernandez Tax and Accounting)', 'lead', 3, '2026-06-09 11:30:00', 'Sales', 3, 'completed'),
  (40, 6, 'income', 360000.00, 'Deal Closed: Teresa Lim (Bellaluz Bakery)', 'lead', 4, '2026-06-24 11:30:00', 'Sales', 3, 'completed'),
  (41, 2, 'income', 2320000.00, 'Product Sales - June', 'manual', NULL, '2026-06-25 15:30:00', 'Sales', 1, 'completed'),
  (42, 2, 'expense', 2100000.00, 'Payroll - June', 'manual', NULL, '2026-06-28 16:45:00', 'Payroll', 1, 'completed'),
  (43, 2, 'expense', 180000.00, 'Office Lease - July', 'manual', NULL, '2026-07-01 09:00:00', 'Operations', 1, 'completed'),
  (44, 3, 'expense', 150000.00, 'Cloud and Software Subscriptions - July', 'manual', NULL, '2026-07-03 09:30:00', 'IT', 1, 'completed'),
  (45, 3, 'income', 630000.00, 'Managed Services Retainers - July', 'manual', NULL, '2026-07-05 10:15:00', 'Services', 1, 'completed'),
  (46, 2, 'expense', 330000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 9, '2026-07-14 14:00:00', 'Marketing', 3, 'completed'),
  (47, 7, 'income', 1020000.00, 'Deal Closed: Rosalie Dizon (Dizon and Partners Law Office)', 'lead', 5, '2026-07-21 11:30:00', 'Sales', 3, 'completed'),
  (48, 2, 'income', 2200000.00, 'Product Sales - July', 'manual', NULL, '2026-07-25 15:30:00', 'Sales', 1, 'completed'),
  (49, 2, 'expense', 2200000.00, 'Payroll - July', 'manual', NULL, '2026-07-28 16:45:00', 'Payroll', 1, 'completed'),
  (50, 2, 'expense', 180000.00, 'Office Lease - August', 'manual', NULL, '2026-08-01 09:00:00', 'Operations', 1, 'completed'),
  (51, 2, 'expense', 200000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 10, '2026-08-01 14:00:00', 'Marketing', 3, 'completed'),
  (52, 3, 'expense', 150000.00, 'Cloud and Software Subscriptions - August', 'manual', NULL, '2026-08-03 09:30:00', 'IT', 1, 'completed'),
  (53, 3, 'income', 630000.00, 'Managed Services Retainers - August', 'manual', NULL, '2026-08-05 10:15:00', 'Services', 1, 'completed'),
  (54, 6, 'income', 1230000.00, 'Deal Closed: Kevin Uy (Uy Family Health Clinic)', 'lead', 6, '2026-08-18 11:30:00', 'Sales', 3, 'completed'),
  (55, 2, 'expense', 160000.00, 'Budget Approved: Warehouse Shelving (Inventory)', 'budget_request', 13, '2026-08-19 14:00:00', 'Equipment', 2, 'completed'),
  (56, 2, 'income', 2510000.00, 'Product Sales - August', 'manual', NULL, '2026-08-25 15:30:00', 'Sales', 1, 'completed'),
  (57, 2, 'expense', 2200000.00, 'Payroll - August', 'manual', NULL, '2026-08-28 16:45:00', 'Payroll', 1, 'completed'),
  (58, 2, 'expense', 180000.00, 'Office Lease - September', 'manual', NULL, '2026-09-01 09:00:00', 'Operations', 1, 'completed'),
  (59, 3, 'expense', 150000.00, 'Cloud and Software Subscriptions - September', 'manual', NULL, '2026-09-03 09:30:00', 'IT', 1, 'completed'),
  (60, 3, 'income', 660000.00, 'Managed Services Retainers - September', 'manual', NULL, '2026-09-05 10:15:00', 'Services', 1, 'completed'),
  (61, 2, 'income', 2590000.00, 'Product Sales - September', 'manual', NULL, '2026-09-25 15:30:00', 'Sales', 1, 'completed'),
  (62, 2, 'expense', 2200000.00, 'Payroll - September', 'manual', NULL, '2026-09-28 16:45:00', 'Payroll', 1, 'completed'),
  (63, 2, 'expense', 180000.00, 'Office Lease - October', 'manual', NULL, '2026-10-01 09:00:00', 'Operations', 1, 'completed'),
  (64, 3, 'expense', 150000.00, 'Cloud and Software Subscriptions - October', 'manual', NULL, '2026-10-03 09:30:00', 'IT', 1, 'completed'),
  (65, 3, 'income', 695000.00, 'Managed Services Retainers - October', 'manual', NULL, '2026-10-05 10:15:00', 'Services', 1, 'completed'),
  (66, 2, 'expense', 400000.00, 'Budget Approved: Campaign Funding (Marketing)', 'budget_request', 14, '2026-10-12 14:00:00', 'Marketing', 3, 'completed'),
  (67, 2, 'income', 2920000.00, 'Product Sales - October', 'manual', NULL, '2026-10-25 15:30:00', 'Sales', 1, 'completed'),
  (68, 2, 'expense', 2200000.00, 'Payroll - October', 'manual', NULL, '2026-10-28 16:45:00', 'Payroll', 1, 'completed'),
  (69, 2, 'expense', 180000.00, 'Office Lease - November', 'manual', NULL, '2026-11-01 09:00:00', 'Operations', 1, 'completed'),
  (70, 3, 'expense', 150000.00, 'Cloud and Software Subscriptions - November', 'manual', NULL, '2026-11-03 09:30:00', 'IT', 1, 'completed'),
  (71, 3, 'income', 700000.00, 'Managed Services Retainers - November', 'manual', NULL, '2026-11-05 10:15:00', 'Services', 1, 'completed'),
  (72, 2, 'expense', 474000.00, 'Budget Approved: Stock Replenishment (Inventory)', 'budget_request', 16, '2026-11-05 14:00:00', 'Equipment', 2, 'completed'),
  (73, 2, 'expense', 180000.00, 'Budget Approved: Audit Software Renewal (Accounting)', 'budget_request', 17, '2026-11-09 14:00:00', 'Professional Fees', 4, 'completed'),
  (74, 2, 'expense', 410000.00, 'Budget Approved: Event Sponsorship (Marketing)', 'budget_request', 15, '2026-11-11 14:00:00', 'Marketing', 3, 'completed'),
  (75, 7, 'income', 840000.00, 'Deal Closed: Sarah Gonzales (Vertex Freight Services)', 'lead', 7, '2026-11-17 11:30:00', 'Sales', 3, 'completed'),
  (76, 6, 'income', 420000.00, 'Deal Closed: Amira Macaraeg (Oakline Pediatric Clinic)', 'lead', 9, '2026-11-24 11:30:00', 'Sales', 3, 'completed'),
  (77, 2, 'income', 3050000.00, 'Product Sales - November', 'manual', NULL, '2026-11-25 15:30:00', 'Sales', 1, 'completed'),
  (78, 2, 'income', 780000.00, 'Managed Services Renewal - Uy Family Health Clinic (invoice sent)', 'manual', NULL, '2026-11-27 11:00:00', 'Services', 1, 'pending'),
  (79, 2, 'expense', 2200000.00, 'Payroll - November', 'manual', NULL, '2026-11-28 16:45:00', 'Payroll', 1, 'completed'),
  (80, 3, 'income', 640000.00, 'Corporate Bulk Order - Mabini Outsourcing Corp (invoice sent)', 'manual', NULL, '2026-11-29 10:30:00', 'Sales', 1, 'pending');

-- Notifications, each addressed to one department
INSERT INTO notifications (notif_id, dept_id, type, message, created_at) VALUES
  (1, 4, 'budget', 'Budget request rejected by Finance: Contract Bookkeeper (PHP 310,000)', '2026-08-07 14:05:00'),
  (2, 2, 'budget', 'Budget request rejected by Finance: Bulk Order - Networking Gear (PHP 319,000)', '2026-08-12 14:05:00'),
  (3, 3, 'lead', 'Deal closed: Kevin Uy from Uy Family Health Clinic - PHP 1,230,000', '2026-08-18 11:35:00'),
  (4, 2, 'budget', 'Budget request approved by Finance: Warehouse Shelving (PHP 160,000)', '2026-08-19 14:05:00'),
  (5, 4, 'system', 'Q3 financial report is ready for review in Accounting', '2026-10-05 10:00:00'),
  (6, 1, 'budget', 'Marketing submitted a budget request for PHP 400,000 - Campaign Funding', '2026-10-09 09:05:00'),
  (7, 3, 'budget', 'Budget request approved by Finance: Campaign Funding (PHP 400,000)', '2026-10-12 14:05:00'),
  (8, 2, 'stock', 'Low stock alert: USB-C Cable 1m - only 112 pcs remaining (threshold: 150)', '2026-10-20 13:21:00'),
  (9, 2, 'stock', 'Low stock alert: Wireless Keyboard - only 9 pcs remaining (threshold: 25)', '2026-10-22 10:36:00'),
  (10, 1, 'budget', 'Marketing submitted a budget request for PHP 410,000 - Event Sponsorship', '2026-10-28 09:05:00'),
  (11, 2, 'stock', 'Low stock alert: Power Adapter 65W - only 18 pcs remaining (threshold: 50)', '2026-10-30 11:06:00'),
  (12, 2, 'stock', 'Low stock alert: Label Printer Rolls - only 14 rolls remaining (threshold: 20)', '2026-10-31 15:46:00'),
  (13, 1, 'system', 'October sales posted: PHP 3,615,000 across product sales and managed services retainers', '2026-11-01 08:00:00'),
  (14, 1, 'budget', 'Inventory submitted a budget request for PHP 474,000 - Stock Replenishment', '2026-11-02 09:05:00'),
  (15, 1, 'budget', 'Accounting submitted a budget request for PHP 180,000 - Audit Software Renewal', '2026-11-04 09:05:00'),
  (16, 2, 'budget', 'Budget request approved by Finance: Stock Replenishment (PHP 474,000)', '2026-11-05 14:05:00'),
  (17, 1, 'budget', 'Marketing submitted a budget request for PHP 280,000 - Campaign Funding', '2026-11-06 09:05:00'),
  (18, 4, 'system', 'Month-end close for October starts Monday', '2026-11-06 16:00:00'),
  (19, 3, 'lead', 'New lead: Fatima Alonto from Crescent Dental Care (SMB Networking Bundle Launch)', '2026-11-07 09:40:00'),
  (20, 3, 'lead', 'New lead: Noel Bernardo from Ironwood Fitness Gym (Christmas Hardware Sale)', '2026-11-08 09:40:00'),
  (21, 4, 'budget', 'Budget request approved by Finance: Audit Software Renewal (PHP 180,000)', '2026-11-09 14:05:00'),
  (22, 3, 'budget', 'Budget request approved by Finance: Event Sponsorship (PHP 410,000)', '2026-11-11 14:05:00'),
  (23, 3, 'lead', 'New lead: Patricia Gomez from Sampaguita Event Services (Christmas Hardware Sale)', '2026-11-12 09:40:00'),
  (24, 3, 'lead', 'New lead: Benedict Yap from Yap Hardware and Construction Supply (SMB Networking Bundle Launch)', '2026-11-16 09:40:00'),
  (25, 3, 'lead', 'Deal closed: Sarah Gonzales from Vertex Freight Services - PHP 840,000', '2026-11-17 11:35:00'),
  (26, 3, 'lead', 'New lead: Michelle Ramos from Ramos Learning Center (Automation Webinar Series)', '2026-11-19 09:40:00'),
  (27, 1, 'budget', 'Marketing submitted a budget request for PHP 150,000 - Campaign Funding', '2026-11-20 09:05:00'),
  (28, 2, 'stock', 'Low stock alert: Power Adapter 65W - only 42 pcs remaining (threshold: 50)', '2026-11-24 09:11:00'),
  (29, 3, 'lead', 'Deal closed: Amira Macaraeg from Oakline Pediatric Clinic - PHP 420,000', '2026-11-24 11:35:00'),
  (30, 3, 'lead', 'New lead: Dante Villar from Villar Cargo Forwarders (Christmas Hardware Sale)', '2026-11-25 09:40:00'),
  (31, 2, 'stock', 'Low stock alert: Wireless Keyboard - only 19 pcs remaining (threshold: 25)', '2026-11-25 15:46:00'),
  (32, 1, 'budget', 'Inventory submitted a budget request for PHP 706,500 - Stock Replenishment', '2026-11-26 09:05:00'),
  (33, 2, 'stock', 'Low stock alert: Wi-Fi 6 Router - only 13 pcs remaining (threshold: 15)', '2026-11-26 09:11:00'),
  (34, 2, 'stock', 'Low stock alert: 8-Port Gigabit Switch - only 17 pcs remaining (threshold: 20)', '2026-11-26 14:26:00'),
  (35, 1, 'budget', 'Accounting submitted a budget request for PHP 90,000 - Year-End Audit Preparation', '2026-11-27 09:05:00'),
  (36, 4, 'system', 'Month-end close for November starts Monday', '2026-11-27 16:00:00'),
  (37, 1, 'system', 'November sales posted: PHP 3,750,000 across product sales and managed services retainers', '2026-11-30 17:00:00');

-- Who has already read which notification (everything else is unread)
INSERT INTO notification_reads (notif_id, user_id, read_at) VALUES
  (6, 2, '2026-10-10 08:00:00'),
  (10, 2, '2026-10-29 08:10:00'),
  (14, 2, '2026-11-03 08:20:00'),
  (15, 2, '2026-11-05 08:30:00'),
  (17, 3, '2026-11-09 09:00:00'),
  (13, 2, '2026-11-02 08:12:00'),
  (13, 3, '2026-11-02 08:40:00'),
  (13, 1, '2026-11-02 09:30:00'),
  (4, 4, '2026-08-19 16:00:00'),
  (4, 5, '2026-08-20 08:15:00'),
  (2, 4, '2026-08-12 15:00:00'),
  (16, 4, '2026-11-05 15:30:00'),
  (16, 5, '2026-11-06 08:20:00'),
  (8, 4, '2026-10-21 08:30:00'),
  (9, 5, '2026-10-23 08:30:00'),
  (11, 4, '2026-10-31 08:45:00'),
  (7, 6, '2026-10-12 15:00:00'),
  (7, 7, '2026-10-13 09:00:00'),
  (22, 6, '2026-11-11 16:00:00'),
  (3, 6, '2026-08-18 12:00:00'),
  (3, 7, '2026-08-18 13:10:00'),
  (25, 7, '2026-11-17 14:00:00'),
  (1, 8, '2026-08-07 15:30:00'),
  (1, 9, '2026-08-08 09:00:00'),
  (21, 9, '2026-11-10 08:30:00'),
  (5, 8, '2026-10-05 11:00:00'),
  (18, 8, '2026-11-06 16:30:00');

-- ---------------------------------------------------------------------
-- To start over (drops everything, including your data):
--   SET FOREIGN_KEY_CHECKS = 0;
--   DROP TABLE IF EXISTS notification_reads, notifications, transactions,
--     budget_requests, leads, campaigns, stock_updates, inventory_items,
--     users, roles, departments;
--   SET FOREIGN_KEY_CHECKS = 1;
-- ---------------------------------------------------------------------
