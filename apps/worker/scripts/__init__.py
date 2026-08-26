"""CLI helpers — run from apps/worker with PYTHONPATH=. or python -m scripts.xxx"""

from __future__ import annotations

import argparse
import logging
import sys
from pathlib import Path

# Allow `python -m scripts.x` from apps/worker
ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.services.ingestion import ingest_equities, ingest_indices, seed_stocks  # noqa: E402
from app.services.pipelines import run_market_health_pipeline, run_screener_pipeline  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def ensure_schema() -> None:
    Base.metadata.create_all(bind=engine)


def seed_universe() -> None:
    ensure_schema()
    with SessionLocal() as db:
        n = seed_stocks(db)
        print(f"Seeded {n} new stocks")


def ingest_eod() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=400)
    args = parser.parse_args()
    ensure_schema()
    with SessionLocal() as db:
        seed_stocks(db)
        eq = ingest_equities(db, days=args.days)
        ix = ingest_indices(db, days=args.days)
        print({"equities": eq, "index_bars": ix})


def run_market_health() -> None:
    ensure_schema()
    with SessionLocal() as db:
        snap = run_market_health_pipeline(db)
        print(snap.as_of, snap.market_state, snap.rationale)


def run_screener() -> None:
    ensure_schema()
    with SessionLocal() as db:
        rows = run_screener_pipeline(db)
        print(f"Wrote {len(rows)} screener rows")


if __name__ == "__main__":
    print("Use: python -m scripts.seed_universe | ingest_eod | run_market_health | run_screener")
