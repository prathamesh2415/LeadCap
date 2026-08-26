# Full product spec (reference)

See chat / original Cursor build prompt for the complete SEPA dashboard specification.

## Phase status

| Phase | Status | Notes |
|-------|--------|--------|
| 1 Data + Market Pulse + Trend Template | **In progress / scaffolded** | yfinance provider, SQLite/Postgres, FastAPI, Next.js UI |
| 2 VCP + sizing + Watchlist | Not started | Stubs on `/watchlist`, `/setups` |
| 3 Paper trading | Not started | Stub on `/paper` |
| 4 Fundamentals + backtests | Not started | |
| 5 Broker API | Not started | `DataProvider` abstraction ready |

## Key design choices (Phase 1)

- **Data:** `YFinanceProvider` behind `DataProvider` ABC — swap later without touching screeners.
- **Criteria:** single source `packages/shared/criteria.json` (TS + Python).
- **Signals:** every Trend Template rule stored with value + threshold; Market State rationale logged to `signal_logs`.
- **Risk settings:** persisted via `/settings` for Phase 2+ position sizing.
