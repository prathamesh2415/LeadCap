# LeadCap — run after PostgreSQL finishes installing

## First-time DB

1. Start PostgreSQL Windows service
2. Double-click **`setup-postgres.bat`** (creates DB, migrates, seeds admin)
3. Double-click **`start-leadcap.bat`**

## After SaaS hardening — also apply new migration

```bat
npm run db:deploy -w @sepa/web
```

Or re-run `setup-postgres.bat`.

## Admin

- username: `admin` / password: `LeadCapAdmin!99`
- Ops: http://localhost:3000/ops (ADMIN only)

## New customer-facing pages

| URL | Purpose |
|-----|---------|
| `/pricing` | Free vs Pro |
| `/terms` · `/privacy` | Legal |
| `/forgot-password` · `/reset-password` | Password reset |
| `/billing` | Renew, cancel at period end, invoices |

## Cron (daily)

Set `CRON_SECRET` in `apps/web/.env`, then Task Scheduler:

```bat
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/subscriptions
```

Expires overdue Pro + queues 3-day expiry reminder emails (EmailOutbox until SMTP is set).

## Auto paper trading (local)

1. `AUTH_DISABLED=0`, Postgres up, login
2. Open **/paper** → turn **Auto ON** → **Run auto cycle now**
3. Optional loop every 15 min: `scripts\auto-paper-loop.bat 15`

Rules: opens only in Confirmed uptrend / Uptrend under pressure; closes at stop or ~2R target. **Never real broker orders.**

## Pulse commodities (Gold / Silver)

Worker lazy-loads GOLD/SILVER on first Pulse visit (`GET /commodities/climate`), or force:

```bat
curl -X POST "http://localhost:8000/jobs/ingest-commodities?days=400"
```

INR ETF proxies: `GOLDBEES.NS` / `SILVERBEES.NS` (price, day/week %, stage).

## See PostgreSQL data

Double-click **`view-postgres.bat`** (Prisma Studio at http://localhost:5555) for users, subscriptions, payments, paper trades.

Same database also has market tables copied from `sepa.db`: `stocks`, `price_bars`, `index_bars`, `screener_results`, `market_health_snapshots`. Prisma Studio does not list those — in pgAdmin or `psql` they are in database `leadcap`.

## Vercel (Next.js web only)

The Python worker cannot run on Vercel. Pulse / screener still need a worker host (your PC, Railway, or Render) and `WORKER_API_URL` pointing at it.

1. Create a hosted Postgres (Neon is simplest): https://neon.tech — copy the connection string.
2. This folder is not a git repo yet. Create one and push to GitHub, then import on https://vercel.com/new.
3. In Vercel project settings set **Root Directory** to `apps/web` (Framework = Next.js).
4. Set environment variables (Production + Preview):

```
DATABASE_URL=postgresql://...neon.tech/leadcap?sslmode=require
AUTH_SECRET=<openssl rand -base64 48>
AUTH_DISABLED=0
WORKER_API_URL=https://your-worker-host.example
APP_BASE_URL=https://your-app.vercel.app
DEV_FAKE_PAYMENTS=0
CRON_SECRET=<long random string>
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

5. After first deploy, from your PC (with `DATABASE_URL` set to the Neon URL):

```bat
npm run db:deploy -w @sepa/web
npm run db:seed -w @sepa/web
```

Do **not** run the default seed against production unless you immediately change the admin password. Default local login is `admin` / `LeadCapAdmin!99`.
