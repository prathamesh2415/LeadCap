from __future__ import annotations

import logging
from datetime import date

import pandas as pd
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.data.provider import (
    COMMODITY_FALLBACKS,
    COMMODITY_TICKERS,
    INDEX_FALLBACKS,
    INDEX_TICKERS,
    DataProvider,
    get_provider,
)
from app.data.universe import SEED_STOCKS, ticker_candidates, to_yfinance
from app.models import IndexBar, PriceBar, Stock
from app.timeutil import lookback_start, today_ist

# Old Yahoo symbols that 404 after rebrands / listings
RETIRED_SYMBOLS = frozenset({"TATAMOTORS", "ZOMATO", "PBFINTECH"})

logger = logging.getLogger(__name__)


def seed_stocks(db: Session) -> int:
    by_symbol = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    added = 0
    for symbol, name, sector, universe in SEED_STOCKS:
        ticker = to_yfinance(symbol)
        if symbol in by_symbol:
            row = by_symbol[symbol]
            row.name = name
            row.sector = sector
            row.universe = universe
            row.yfinance_ticker = ticker
            row.is_active = True
            continue
        db.add(
            Stock(
                symbol=symbol,
                name=name,
                sector=sector,
                universe=universe,
                yfinance_ticker=ticker,
                is_active=True,
            )
        )
        added += 1
    for symbol, row in by_symbol.items():
        if symbol in RETIRED_SYMBOLS:
            row.is_active = False
    db.commit()
    return added


def _upsert_bars_sqlite(db: Session, stock_id: int, frame: pd.DataFrame) -> int:
    count = 0
    for trade_date, row in frame.iterrows():
        td = trade_date if isinstance(trade_date, date) else pd.Timestamp(trade_date).date()
        existing = db.scalar(
            select(PriceBar).where(PriceBar.stock_id == stock_id, PriceBar.trade_date == td)
        )
        vals = {
            "open": float(row["open"]),
            "high": float(row["high"]),
            "low": float(row["low"]),
            "close": float(row["close"]),
            "volume": float(row.get("volume", 0) or 0),
            "adj_close": float(row["adj_close"]) if "adj_close" in row and pd.notna(row["adj_close"]) else None,
        }
        if existing:
            for k, v in vals.items():
                setattr(existing, k, v)
        else:
            db.add(PriceBar(stock_id=stock_id, trade_date=td, **vals))
            count += 1
    db.commit()
    return count


def _upsert_bars_pg(db: Session, stock_id: int, frame: pd.DataFrame) -> int:
    rows = []
    for trade_date, row in frame.iterrows():
        td = trade_date if isinstance(trade_date, date) else pd.Timestamp(trade_date).date()
        rows.append(
            {
                "stock_id": stock_id,
                "trade_date": td,
                "open": float(row["open"]),
                "high": float(row["high"]),
                "low": float(row["low"]),
                "close": float(row["close"]),
                "volume": float(row.get("volume", 0) or 0),
                "adj_close": float(row["adj_close"])
                if "adj_close" in row and pd.notna(row["adj_close"])
                else None,
            }
        )
    if not rows:
        return 0
    stmt = pg_insert(PriceBar).values(rows)
    stmt = stmt.on_conflict_do_update(
        constraint="uq_stock_date",
        set_={
            "open": stmt.excluded.open,
            "high": stmt.excluded.high,
            "low": stmt.excluded.low,
            "close": stmt.excluded.close,
            "volume": stmt.excluded.volume,
            "adj_close": stmt.excluded.adj_close,
        },
    )
    db.execute(stmt)
    db.commit()
    return len(rows)


def ingest_equities(
    db: Session,
    days: int = 400,
    provider: DataProvider | None = None,
    batch_size: int = 25,
) -> dict[str, int]:
    provider = provider or get_provider()
    end = today_ist()
    start = lookback_start(days)
    stocks = list(db.scalars(select(Stock).where(Stock.is_active.is_(True))).all())
    is_sqlite = db.get_bind().dialect.name == "sqlite"
    written = 0
    failed = 0

    for i in range(0, len(stocks), batch_size):
        batch = stocks[i : i + batch_size]
        tickers = [s.yfinance_ticker for s in batch]
        frames = provider.fetch_many(tickers, start, end)
        for stock in batch:
            frame = frames.get(stock.yfinance_ticker)
            if frame is None or frame.empty:
                for alt in ticker_candidates(stock.symbol, stock.yfinance_ticker):
                    if alt == stock.yfinance_ticker:
                        continue
                    alt_frame = provider.fetch_ohlcv(alt, start, end)
                    if alt_frame is not None and not alt_frame.empty:
                        frame = alt_frame
                        stock.yfinance_ticker = alt
                        logger.info("Using fallback ticker %s for %s", alt, stock.symbol)
                        break
            if frame is None or frame.empty:
                logger.warning("No data for %s", stock.symbol)
                failed += 1
                continue
            if is_sqlite:
                written += _upsert_bars_sqlite(db, stock.id, frame)
            else:
                written += _upsert_bars_pg(db, stock.id, frame)
        logger.info("Ingested batch %s–%s", i + 1, min(i + batch_size, len(stocks)))

    return {"stocks": len(stocks), "bars_upserted": written, "failed": failed}


def _ingest_index_symbol(
    db: Session,
    *,
    index_symbol: str,
    primary: str,
    fallbacks: list[str],
    provider: DataProvider,
    start: date,
    end: date,
    is_sqlite: bool,
) -> int:
    candidates = [primary] + [t for t in fallbacks if t != primary]
    frame = pd.DataFrame()
    used = None
    for ticker in candidates:
        frame = provider.fetch_ohlcv(ticker, start, end)
        if not frame.empty and len(frame) > 50:
            used = ticker
            break
    if frame.empty:
        logger.warning("No index/commodity data for %s", index_symbol)
        return 0
    logger.info("Index/commodity %s via %s (%s bars)", index_symbol, used, len(frame))
    count = 0
    for trade_date, row in frame.iterrows():
        td = trade_date if isinstance(trade_date, date) else pd.Timestamp(trade_date).date()
        vals = {
            "open": float(row["open"]),
            "high": float(row["high"]),
            "low": float(row["low"]),
            "close": float(row["close"]),
            "volume": float(row.get("volume", 0) or 0),
        }
        if is_sqlite:
            existing = db.scalar(
                select(IndexBar).where(
                    IndexBar.index_symbol == index_symbol, IndexBar.trade_date == td
                )
            )
            if existing:
                for k, v in vals.items():
                    setattr(existing, k, v)
            else:
                db.add(IndexBar(index_symbol=index_symbol, trade_date=td, **vals))
                count += 1
        else:
            stmt = pg_insert(IndexBar).values(index_symbol=index_symbol, trade_date=td, **vals)
            stmt = stmt.on_conflict_do_update(
                constraint="uq_index_date",
                set_={
                    "open": stmt.excluded.open,
                    "high": stmt.excluded.high,
                    "low": stmt.excluded.low,
                    "close": stmt.excluded.close,
                    "volume": stmt.excluded.volume,
                },
            )
            db.execute(stmt)
            count += 1
    db.commit()
    return count


def ingest_indices(db: Session, days: int = 400, provider: DataProvider | None = None) -> int:
    provider = provider or get_provider()
    end = today_ist()
    start = lookback_start(days)
    is_sqlite = db.get_bind().dialect.name == "sqlite"
    count = 0

    for index_symbol, primary in INDEX_TICKERS.items():
        count += _ingest_index_symbol(
            db,
            index_symbol=index_symbol,
            primary=primary,
            fallbacks=INDEX_FALLBACKS.get(index_symbol, []),
            provider=provider,
            start=start,
            end=end,
            is_sqlite=is_sqlite,
        )

    for commodity_symbol, primary in COMMODITY_TICKERS.items():
        count += _ingest_index_symbol(
            db,
            index_symbol=commodity_symbol,
            primary=primary,
            fallbacks=COMMODITY_FALLBACKS.get(commodity_symbol, []),
            provider=provider,
            start=start,
            end=end,
            is_sqlite=is_sqlite,
        )

    return count


def ingest_commodities(
    db: Session, days: int = 400, provider: DataProvider | None = None
) -> int:
    """Fetch GOLD/SILVER ETF bars only (fast path for Pulse commodity climate)."""
    provider = provider or get_provider()
    end = today_ist()
    start = lookback_start(days)
    is_sqlite = db.get_bind().dialect.name == "sqlite"
    count = 0
    for commodity_symbol, primary in COMMODITY_TICKERS.items():
        count += _ingest_index_symbol(
            db,
            index_symbol=commodity_symbol,
            primary=primary,
            fallbacks=COMMODITY_FALLBACKS.get(commodity_symbol, []),
            provider=provider,
            start=start,
            end=end,
            is_sqlite=is_sqlite,
        )
    return count
