"""Copy market-data tables from local sepa.db (SQLite) into PostgreSQL.

Run from apps/worker:

    .venv\\Scripts\\python.exe -m scripts.migrate_sqlite_to_postgres

Default target: same leadcap DB the Next.js app uses.
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import pandas as pd
from sqlalchemy import create_engine, inspect, text

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.db import Base  # noqa: E402
from app.models import (  # noqa: E402
    AppSettings,
    IndexBar,
    MarketHealthSnapshot,
    PriceBar,
    ScreenerResult,
    SignalLog,
    Stock,
)

SQLITE_PATH = ROOT / "sepa.db"
DEFAULT_PG = (
    "postgresql+psycopg2://leadcap:leadcap_local_change_me@localhost:5432/leadcap"
)

# Parent tables first (FK order)
TABLES: list[str] = [
    Stock.__tablename__,
    PriceBar.__tablename__,
    IndexBar.__tablename__,
    MarketHealthSnapshot.__tablename__,
    ScreenerResult.__tablename__,
    AppSettings.__tablename__,
    SignalLog.__tablename__,
]

JSON_COLUMNS: dict[str, tuple[str, ...]] = {
    "market_health_snapshots": ("payload",),
    "screener_results": ("rules", "vcp"),
    "app_settings": ("value",),
    "signal_logs": ("payload",),
}


def _parse_json(value: object) -> object | None:
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    if isinstance(value, (dict, list)):
        return value
    if isinstance(value, (bytes, bytearray)):
        value = value.decode("utf-8")
    if isinstance(value, str):
        text_value = value.strip()
        if not text_value or text_value.lower() == "none":
            return None
        return json.loads(text_value)
    return value


def _clean_row(row: dict, json_cols: tuple[str, ...]) -> dict:
    out: dict = {}
    for key, value in row.items():
        if value is not None and isinstance(value, float) and math.isnan(value):
            value = None
        if pd.isna(value) if not isinstance(value, (list, dict)) else False:
            value = None
        if key in json_cols:
            value = _parse_json(value)
        out[key] = value
    return out


def _reset_serial(conn, table: str) -> None:
    conn.execute(
        text(
            f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
            f"COALESCE((SELECT MAX(id) FROM {table}), 1))"
        )
    )


def migrate(sqlite_path: Path, pg_url: str) -> None:
    if not sqlite_path.exists():
        raise SystemExit(f"SQLite file not found: {sqlite_path}")

    sqlite_engine = create_engine(f"sqlite:///{sqlite_path.as_posix()}")
    pg_engine = create_engine(pg_url, pool_pre_ping=True)

    print(f"Source: {sqlite_path}")
    print(f"Target: {pg_url}")

    Base.metadata.create_all(bind=pg_engine)

    sqlite_tables = set(inspect(sqlite_engine).get_table_names())
    copied: dict[str, int] = {}

    with pg_engine.begin() as conn:
        for table in reversed(TABLES):
            if inspect(pg_engine).has_table(table):
                conn.execute(text(f"TRUNCATE TABLE {table} RESTART IDENTITY CASCADE"))

        for table in TABLES:
            if table not in sqlite_tables:
                print(f"skip missing sqlite table: {table}")
                continue
            df = pd.read_sql_query(f'SELECT * FROM "{table}"', sqlite_engine)
            json_cols = JSON_COLUMNS.get(table, ())
            records = [_clean_row(r, json_cols) for r in df.to_dict(orient="records")]
            if not records:
                copied[table] = 0
                print(f"{table}: 0 rows")
                continue
            table_obj = Base.metadata.tables[table]
            chunk = 500
            for i in range(0, len(records), chunk):
                conn.execute(table_obj.insert(), records[i : i + chunk])
            _reset_serial(conn, table)
            copied[table] = len(records)
            print(f"{table}: {len(records)} rows")

    print("Migration complete:", copied)


if __name__ == "__main__":
    pg = os.environ.get("POSTGRES_URL") or os.environ.get("DATABASE_URL") or DEFAULT_PG
    if pg.startswith("sqlite"):
        pg = DEFAULT_PG
    if pg.startswith("postgresql://"):
        pg = pg.replace("postgresql://", "postgresql+psycopg2://", 1)
    migrate(SQLITE_PATH, pg)
