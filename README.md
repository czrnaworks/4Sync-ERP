# 4Sync ERP

## School Project Notice

4Sync ERP is a school project developed and owned by **SBIT - 2D Group 1 - Information Management CC105 (School Year 26-27) QUEZON CITY UNIVERSITY**.

The included company, accounts, transactions, inventory, campaigns, leads, and other sample records are mocked for demonstration and coursework. Do not use the project to store real personal, financial, or business information.

## About

4Sync ERP is a role-based operations dashboard for Finance, Inventory, Marketing, and Accounting. It is built as a React and TypeScript frontend with a PHP API that connects to MySQL.

The frontend does not connect directly to MySQL. Database access and authentication are handled by the PHP API.

## Technology

- React, TypeScript, and Vite
- PHP with PDO
- MySQL or MariaDB through XAMPP
- Tailwind CSS

## Run Locally

1. Install Node.js and XAMPP.
2. Start Apache and MySQL in the XAMPP Control Panel.
3. Follow [DATABASE_SETUP.md](DATABASE_SETUP.md) to import or configure the database, API, and restricted database account.
4. Install frontend packages and start Vite:

   ```bash
   npm ci
   npm run dev
   ```

5. Open `http://localhost:8443`.

Sample users and mocked records are defined in `schema.sql`. Sample credentials in that file are for local coursework demonstrations only.

## Database-Connected Areas

Authentication, Inventory, Finance, Marketing, Accounting reports, profile details, and notification read state use the PHP API. Notification preferences are stored per user in MySQL after the preferences table migration has been applied.

## Project Files

- `schema.sql`: MySQL schema and fictional sample data for a fresh database.
- `notification_preferences.sql`: one-time migration for an existing database that does not yet have the preferences table.
- `DATABASE_SETUP.md`: XAMPP, phpMyAdmin, API, and MySQL account setup instructions.
- `src/`: React application source.
