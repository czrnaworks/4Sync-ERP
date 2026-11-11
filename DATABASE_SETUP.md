# Local Database Setup

These instructions are for a local Windows development setup using XAMPP. Keep Apache and MySQL local; do not expose XAMPP or port-forward it to the internet.

## Fresh Database

1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. Open `http://localhost/phpmyadmin`.
3. Select **Import**, choose the project's `schema.sql`, and click **Go**. The script creates the `foursync` database and loads fictional sample data. Import it only into an empty database.

## Move an Existing Database to Another PC

1. On the old PC, select `foursync` in phpMyAdmin and use **Export** to save the current database as an SQL file. This preserves records added after the project schema was first imported.
2. On the new PC, start XAMPP, open phpMyAdmin, and use **Import** to load that exported SQL file.
3. If the exported database does not contain these recent additions, run each applicable migration once from phpMyAdmin's Import tab:
  - `notification_preferences.sql` creates per-user notification settings.
  - `budget_purchased_date.sql` adds the purchase date to budget requests.

Do not import `schema.sql` over an existing populated database. It is for a fresh database; use an export/import to move current data.

## Create the Restricted API Account

After the `foursync` database and its tables exist, select `foursync` in phpMyAdmin and open the **SQL** tab. Run the following as a MySQL administrator. Replace the password with a long, unique password; use the same password in the API config below. If `foursync_api` already exists on this PC, skip the `CREATE USER` statement and run the grants only.

```sql
CREATE USER 'foursync_api'@'127.0.0.1'
  IDENTIFIED BY 'REPLACE_WITH_A_LONG_RANDOM_PASSWORD';

GRANT SELECT, UPDATE ON foursync.users TO 'foursync_api'@'127.0.0.1';
GRANT SELECT ON foursync.roles TO 'foursync_api'@'127.0.0.1';
GRANT SELECT ON foursync.departments TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE, DELETE ON foursync.inventory_items TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT ON foursync.stock_updates TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT ON foursync.transactions TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE ON foursync.budget_requests TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE ON foursync.campaigns TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE ON foursync.leads TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT ON foursync.notifications TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE ON foursync.notification_reads TO 'foursync_api'@'127.0.0.1';
GRANT SELECT, INSERT, UPDATE ON foursync.notification_preferences TO 'foursync_api'@'127.0.0.1';
```

A successful `GRANT` may report an empty result set; that is normal. `FLUSH PRIVILEGES` is not required after `CREATE USER` or `GRANT`.

## Configure the PHP API

Copy the PHP API folder to:

```text
C:\xampp\htdocs\foursync-api
```

Create this config file outside `htdocs`:

```text
C:\xampp\private\foursync-api-config.php
```

Use the following structure and set the password you chose above:

```php
<?php
declare(strict_types=1);

return [
    'host' => '127.0.0.1',
    'port' => 3306,
    'database' => 'foursync',
    'username' => 'foursync_api',
    'password' => 'YOUR_UNIQUE_DATABASE_PASSWORD',
];
```

Do not put the database password in the React app, a `VITE_` variable, or a file served from `htdocs`. Do not commit the config file or share its password.

## Run the App

From the project directory, run:

```bash
npm ci
npm run dev
```

Open `http://localhost:8443`. Use the fictional sample credentials documented in `schema.sql` only for local testing.

## Verify Setup

- `http://localhost/foursync-api/csrf.php` should return a CSRF token.
- Sign in through the app and confirm the page allowed for the account's role loads.
- In phpMyAdmin, do not use the `foursync_api` account for administrative database tasks; use it only for the app's least-privilege connection.
