"""CLI: sync Nifty 500 + F&O lots from NSE (live)."""

from __future__ import annotations

import logging
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.db import Base, SessionLocal, engine, ensure_schema  # noqa: E402
from app.services.nse_sync import sync_all_nse_meta  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


def main() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    with SessionLocal() as db:
        result = sync_all_nse_meta(db)
        print(result)


if __name__ == "__main__":
    main()
