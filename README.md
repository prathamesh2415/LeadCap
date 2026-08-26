# Minervini SEPA Dashboard

Personal NSE/BSE decision-support dashboard based on Mark Minervini's SEPA methodology, with paper trading.

> **Not investment advice.** Paper-trade first; real capital is your responsibility.

## Monorepo layout

```
apps/web          Next.js dashboard
apps/worker       Python: ingestion, market health, screening
packages/shared   Shared criteria thresholds & types (JSON/TS)
```

## Prerequisites

- Node.js 20+
- Python 3.11+
- Docker (for Postgres) — or set `DATABASE_URL` to an existing Postgres

## Quick start (Phase 1)

### 1. Database (optional)

Phase 1 defaults to **SQLite** (`apps/worker/sepa.db`) so you can start without Docker.

For Postgres later:

```bash
docker compose up -d
# set DATABASE_URL=postgresql+psycopg2://sepa:sepa@localhost:5432/sepa in apps/worker/.env
```

### 2. Worker

```bash
cd apps/worker
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # or cp .env.example .env

python -m scripts.seed_universe
python -m scripts.ingest_eod --days 400
python -m scripts.run_market_health
python -m scripts.run_screener
uvicorn app.main:app --reload --port 8000
```

### 3. Web

```bash
cd apps/web
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Phase 1 features

- Daily EOD OHLCV ingestion (yfinance, `.NS` symbols)
- **Market Pulse**: index stages, breadth, distribution days, follow-through, composite Market State
- **Screener**: Minervini 8-point Trend Template + RS rating (≥70 default filter)
- Settings for capital / risk % (used by later position sizing)

## Data note

yfinance is free and good enough to start. The worker's `DataProvider` interface lets you swap to jugaad-data or a broker API later without rewriting screeners.
