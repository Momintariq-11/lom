# Deploying LOM to Cloudflare Workers + D1

This repository is configured as a single **Cloudflare Worker with Static Assets + D1** (`wrangler.jsonc`), serving both the React web app (`dist/`) and the `/api/*` backend (`worker/index.ts`) from one URL. Your previous `log-textile-db` database is left untouched.

## 1. Create the D1 Database
```bash
npx wrangler login
npx wrangler d1 create lom-textile-db
```
Copy the returned `database_id` into `wrangler.jsonc` (`d1_databases[0].database_id`).

## 2. Apply Migrations to D1
```bash
npm run cf:d1:migrate:remote
```
This runs:
- `d1/migrations/0001_lom_phase2_core.sql` (users, permissions, sessions, serials, closed days, audit logs)
- `d1/migrations/0002_lom_phase2_seed.sql` (Admin `admin@lom.pk` / `LomAdmin!2026` and Staff `staff@lom.pk` / `LomStaff!2026`, with forced password change on first login)
- `d1/migrations/0003_lom_phases3_to_5.sql` (parties, lots, rolls, stage jobs, sales, payments/expenses, double-entry ledger)

## 3. Deploy Web App + Worker API
```bash
npm run cf:deploy
```

## 4. Connect the macOS Desktop App
Set `VITE_API_BASE_URL=https://lom-textile.<your-subdomain>.workers.dev` in `.env.local` before running `npm run desktop:pack:mac` so the `.app` and web app share the same live D1 database.
