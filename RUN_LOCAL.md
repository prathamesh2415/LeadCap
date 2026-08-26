# RupeeRisk — run after PostgreSQL finishes installing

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

## Mohol commodities (Gold / Silver)

Worker lazy-loads GOLD/SILVER on first Mohol visit (`GET /commodities/climate`), or force:

```bat
curl -X POST "http://localhost:8000/jobs/ingest-commodities?days=400"
```

INR ETF proxies: `GOLDBEES.NS` / `SILVERBEES.NS` (price, day/week %, stage).

## See PostgreSQL data

Double-click **`view-postgres.bat`** (Prisma Studio at http://localhost:5555) for users, subscriptions, payments, paper trades.

Same database also has market tables copied from `sepa.db`: `stocks`, `price_bars`, `index_bars`, `screener_results`, `market_health_snapshots`. Prisma Studio does not list those — in pgAdmin or `psql` they are in database `leadcap`.

## Vercel (Next.js web only)

The Python worker cannot run on Vercel. Mohol / screener still need a worker host (your PC, Railway, or Render) and `WORKER_API_URL` pointing at it.

### Why login fails on Vercel (checklist)

If `/api/ops/health` says `DATABASE_URL resolved to an empty string` / `db: "not_configured"`: the variable is missing or blank in **Vercel**, not on your PC. Local `apps/web/.env` is gitignored and is never uploaded.

1. Create a free [Neon](https://console.neon.tech) project → copy the connection string.
2. Vercel → your project → **Settings → Environment Variables**:
   - `DATABASE_URL` = Neon URL (`?sslmode=require`). If port **6543** (pooler), add `&pgbouncer=true`
   - `AUTH_SECRET` = 32+ random characters
   - `AUTH_DISABLED` = `0`
   - Tick **Production** and **Preview**, then **Save**
3. **Redeploy** (Deployments → ⋮ → Redeploy). Env changes do not apply to an already-running deploy.

Then:

1. **DATABASE_URL** must be that **Neon** URL, not `localhost`.
2. **AUTH_SECRET** — at least 32 characters (`openssl rand -base64 48`). Redeploy after adding it.
3. **AUTH_DISABLED=0**
4. **Users exist** on that Neon DB. Double-click **`setup-neon.bat`** and paste the Neon connection string (real password). That creates tables + `admin` / `LeadCapAdmin!99`. Do **not** type users by hand in the Neon SQL editor (passwords must be hashed).

Then log in with `admin` / `LeadCapAdmin!99` (change after first login).

5. Open `https://YOUR-APP.vercel.app/api/ops/health` — `ok: true`, `authSecretSet: true`, `counts.users` > 0. If `db: unreachable`, env/DB is wrong.

6. Root Directory in Vercel = `apps/web`.

```
DATABASE_URL=postgresql://USER:PASS@ep-....neon.tech/neondb?sslmode=require
AUTH_SECRET=<openssl rand -base64 48>
AUTH_DISABLED=0
WORKER_API_URL=https://your-worker-host.example
APP_BASE_URL=https://your-app.vercel.app
DEV_FAKE_PAYMENTS=0
CRON_SECRET=<long random string>
```
