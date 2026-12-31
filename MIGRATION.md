# Database Migration Guide

This document outlines the steps to migrate your database away from Neon DB (or any PostgreSQL provider) to a new PostgreSQL provider (like Supabase, AWS RDS, Render, etc.). 

Since Nexus relies on **Next.js, Prisma, and PostgreSQL**, there is **zero vendor lock-in**. Migrating is generally a process of dumping the exact data from your current database and importing it into the new one, then updating your connection strings.

---

## 🚀 Prerequisites

1. You must have PostgreSQL installed locally on your machine specifically to access the `pg_dump` and `psql` / `pg_restore` command-line tools.
   - **Windows:** Installed via EnterpriseDB or Postgres.app.
   - **Mac:** `brew install postgresql`
   - **Linux:** `sudo apt install postgresql-client`

---

## 🛠️ Step-by-Step Migration Process

### Step 1: Backup (Dump) Your Current Data

You need to extract all the data and schema from your current provider (Neon).

1. Find your current `DATABASE_URL` string in your `.env.local` or environment variables on Vercel.
2. Run the following command in your terminal to export a backup file. Keep the connection string secret!

```bash
# We recommend keeping backups in a dedicated folder
mkdir -p backups
pg_dump "postgres://[YOUR_CURRENT_USER]:[YOUR_CURRENT_PASSWORD]@[YOUR_NEON_DOMAIN].neon.tech/neondb?sslmode=require" -F c > backups/nexus_backup.dump
```
*(The `-F c` flag tells `pg_dump` to create an optimized custom-format backup file. Our `.gitignore` is configured to ignore the `backups/` folder and `*.dump` files so you don't accidentally commit your sensitive database data to Git).*

### Step 2: Create a New Database

1. Sign up for your new provider (e.g., Supabase, Render, Aiven, or self-host your own Postgres instance).
2. Create a new PostgreSQL database.
3. Retrieve the **Connection String** (`DATABASE_URL`) from your new provider.

### Step 3: Update Your Environment Variables

Update your local codebase to point to the new database.

1. Open `.env.local`
2. Replace your existing URL with the new one:
```env
# Change this:
DATABASE_URL="postgres://old_neon_db_url..."
DIRECT_URL="postgres://old_neon_db_url..."

# To this:
DATABASE_URL="postgres://new_provider_db_url..."
DIRECT_URL="postgres://new_provider_db_url..."
```

### Step 4. Check the destination

Use a new, empty database for the restore. Make sure the dump includes both the schema and data. This repository has no baseline migration history. Running Prisma schema sync against an existing database could remove legacy tables. Keep the original database and backup intact.

### Step 5. Restore into the empty destination

Use a PostgreSQL service profile with credentials stored outside the repository. Confirm it points to the new database before running the restore.

```bash
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --dbname=service=nexus_restore nexus_backup.dump
```

## Verification

1. Compare schema, relations and counts for notes and notebooks. Check that any existing legacy tables and JSON content survived the restore.
2. Test login, editing, recovery and downloads against a separate disposable test instance.
3. After review, switch both production connection variables together. Keep the previous configuration available for rollback.

## ⚠️ Notes on Specific Providers
* **Supabase**: If you move to Supabase, they use connection pooling for Next.js serverless functions. Ensure your `DATABASE_URL` points to the connection pooler port (often `6543`) and your `DIRECT_URL` (in `.env`) points to the direct session port (`5432`). 
* **Database Pauses**: If switching to another free tier, be aware of cold-starts and inactivity pauses (e.g., Supabase's 7-day auto-pause).
