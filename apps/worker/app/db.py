from collections.abc import Generator
import logging

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

logger = logging.getLogger(__name__)

# Columns added after the first create_all — SQLite cannot ALTER via SQLAlchemy models alone
STOCK_COLUMN_MIGRATIONS: list[tuple[str, str]] = [
    ("is_fno", "ALTER TABLE stocks ADD COLUMN is_fno BOOLEAN DEFAULT 0"),
    ("fno_lot_size", "ALTER TABLE stocks ADD COLUMN fno_lot_size INTEGER"),
    ("lot_updated_at", "ALTER TABLE stocks ADD COLUMN lot_updated_at DATETIME"),
    ("cap_segment", "ALTER TABLE stocks ADD COLUMN cap_segment VARCHAR(16) DEFAULT 'UNKNOWN'"),
]

SCREENER_COLUMN_MIGRATIONS: list[tuple[str, str]] = [
    ("vcp", "ALTER TABLE screener_results ADD COLUMN vcp JSON"),
]


def _engine_kwargs(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    return {"pool_pre_ping": True}


engine = create_engine(settings.sa_database_url, **_engine_kwargs(settings.sa_database_url))
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def ensure_schema() -> None:
    """Add columns introduced after first create_all (SQLite/Postgres safe)."""
    with engine.begin() as conn:
        dialect = engine.dialect.name
        if dialect == "sqlite":
            stock_cols = {
                row[1] for row in conn.execute(text("PRAGMA table_info(stocks)")).fetchall()
            }
            if stock_cols:
                for name, ddl in STOCK_COLUMN_MIGRATIONS:
                    if name not in stock_cols:
                        conn.execute(text(ddl))
                        logger.info("Migrated stocks.%s", name)
            screen_cols = {
                row[1]
                for row in conn.execute(text("PRAGMA table_info(screener_results)")).fetchall()
            }
            if screen_cols:
                for name, ddl in SCREENER_COLUMN_MIGRATIONS:
                    if name not in screen_cols:
                        conn.execute(text(ddl))
                        logger.info("Migrated screener_results.%s", name)
        else:
            for name, _ in STOCK_COLUMN_MIGRATIONS:
                if name == "is_fno":
                    conn.execute(
                        text(
                            "ALTER TABLE stocks ADD COLUMN IF NOT EXISTS "
                            "is_fno BOOLEAN DEFAULT FALSE"
                        )
                    )
                elif name == "fno_lot_size":
                    conn.execute(
                        text("ALTER TABLE stocks ADD COLUMN IF NOT EXISTS fno_lot_size INTEGER")
                    )
                elif name == "lot_updated_at":
                    conn.execute(
                        text(
                            "ALTER TABLE stocks ADD COLUMN IF NOT EXISTS "
                            "lot_updated_at TIMESTAMPTZ"
                        )
                    )
                elif name == "cap_segment":
                    conn.execute(
                        text(
                            "ALTER TABLE stocks ADD COLUMN IF NOT EXISTS "
                            "cap_segment VARCHAR(16) DEFAULT 'UNKNOWN'"
                        )
                    )
            conn.execute(
                text("ALTER TABLE screener_results ADD COLUMN IF NOT EXISTS vcp JSONB")
            )


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
