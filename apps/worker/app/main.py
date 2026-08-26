from __future__ import annotations

import logging
from datetime import date
from typing import Any

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.analytics.indicators import enrich_ohlcv
from app.config import settings
from app.criteria import load_criteria
from app.db import Base, SessionLocal, engine, ensure_schema, get_db
from app.models import AppSettings, IndexBar, MarketHealthSnapshot, PriceBar, ScreenerResult, Stock
from app.services.ingestion import ingest_commodities, ingest_equities, ingest_indices, seed_stocks
from app.services.nse_sync import (
    sync_all_nse_meta,
    sync_cap_segments,
    sync_fno_lots,
    sync_nifty_universe,
)
from app.services.pipelines import (
    data_freshness,
    run_market_health_pipeline,
    run_screener_pipeline,
)
from app.services.pulse_extras import compute_day_movers, ensure_commodity_climate
from app.services.sector_heatmap import compute_sector_heatmap
from app.services.ath_screen import compute_ath_screen
from app.data.nse_live import fetch_option_atm_premium
from app.timeutil import today_ist

logger = logging.getLogger(__name__)

app = FastAPI(title="LeadCap Worker API", version="0.1.0")

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    db = SessionLocal()
    try:
        has_bars = db.scalar(select(PriceBar.id).limit(1))
        has_screen = db.scalar(select(ScreenerResult.id).limit(1))
        if has_bars and not has_screen:
            logger.info("Price data present but no screener rows — computing Trend Template")
            run_screener_pipeline(db)
    except Exception:
        logger.exception("Startup screener compute skipped")
    finally:
        db.close()


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "Minervini SEPA worker API",
        "dashboard": "http://localhost:3000",
        "docs": "/docs",
        "health": "/health",
    }


class SettingsBody(BaseModel):
    accountSizeInr: float = Field(ge=10_000)
    maxRiskPctPerTrade: float = Field(ge=0.1, le=5)
    maxPositionWeightPct: float = Field(ge=1, le=50)
    maxPortfolioHeatPct: float = Field(ge=1, le=20)
    universe: str = "MID_SMALL"
    defaultStopPct: float = Field(ge=3, le=15)
    riskPreset: str | None = None


DEFAULT_SETTINGS = {
    "accountSizeInr": 1_000_000,
    "maxRiskPctPerTrade": 1.0,
    "maxPositionWeightPct": 20,
    "maxPortfolioHeatPct": 6,
    "universe": "MID_SMALL",
    "defaultStopPct": 8,
    "riskPreset": "balanced",
}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/criteria")
def criteria() -> dict[str, Any]:
    return load_criteria()


@app.get("/market-health/latest")
def market_health_latest(db: Session = Depends(get_db)) -> dict[str, Any]:
    snap = db.scalar(
        select(MarketHealthSnapshot).order_by(MarketHealthSnapshot.as_of.desc()).limit(1)
    )
    if not snap:
        raise HTTPException(404, "No market health snapshot — run ingestion + market health first")
    return {
        "asOf": snap.as_of.isoformat(),
        "marketState": snap.market_state,
        "rationale": snap.rationale,
        "payload": snap.payload,
    }


@app.get("/screener")
def screener(
    min_score: int = Query(0, ge=0, le=8),
    min_rs: float = Query(0, ge=0, le=99),
    cap: str | None = Query(
        "ALL",
        description="ALL (full market) or MID,SMALL,LARGE",
    ),
    as_of: date | None = None,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    q = select(ScreenerResult)
    if as_of:
        q = q.where(ScreenerResult.as_of == as_of)
    else:
        latest = db.scalar(select(ScreenerResult.as_of).order_by(ScreenerResult.as_of.desc()).limit(1))
        if not latest:
            return {"asOf": None, "capFilter": cap or "ALL", "rows": []}
        q = q.where(ScreenerResult.as_of == latest)
        as_of = latest

    q = q.where(ScreenerResult.trend_score >= min_score, ScreenerResult.rs_rating >= min_rs)
    q = q.order_by(ScreenerResult.trend_score.desc(), ScreenerResult.rs_rating.desc())
    rows = db.scalars(q).all()
    symbols = [r.symbol for r in rows]
    stocks = {
        s.symbol: s
        for s in db.scalars(select(Stock).where(Stock.symbol.in_(symbols))).all()
    } if symbols else {}

    cap_filter = cap or "ALL"
    allowed: set[str] | None = None
    if cap_filter.upper() not in {"ALL", "*"}:
        allowed = {c.strip().upper() for c in cap_filter.split(",") if c.strip()}

    out_rows: list[dict[str, Any]] = []
    for r in rows:
        meta = stocks.get(r.symbol)
        seg = (meta.cap_segment if meta else None) or "UNKNOWN"
        if allowed and seg not in allowed:
            continue
        out_rows.append(
            {
                "symbol": r.symbol,
                "name": r.name,
                "sector": r.sector,
                "capSegment": seg,
                "ltp": r.ltp,
                "rsRating": r.rs_rating,
                "pctFrom52wHigh": r.pct_from_52w_high,
                "pctAbove52wLow": r.pct_above_52w_low,
                "trendScore": r.trend_score,
                "volumeVs50Avg": r.volume_vs_50avg,
                "rules": r.rules,
                "vcp": r.vcp,
                "isFno": bool(meta.is_fno) if meta else False,
                "fnoLotSize": meta.fno_lot_size if meta else None,
                "lotUpdatedAt": (
                    meta.lot_updated_at.isoformat() if meta and meta.lot_updated_at else None
                ),
            }
        )

    return {
        "asOf": as_of.isoformat() if as_of else None,
        "capFilter": cap_filter,
        "segmentNote": "LeadCap screens the full NSE stock market using the Trend Template.",
        "rows": out_rows,
    }


@app.get("/market/leaders")
def market_leaders(
    limit: int = Query(8, ge=1, le=25),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Bull = top day gainers, Bear = top day losers (full universe — not SEPA / watchlist)."""
    return compute_day_movers(db, limit=limit)


@app.get("/commodities/climate")
def commodities_climate(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Gold/Silver ETF climate with price, day/week change, and stage — lazy-ingests if empty."""
    return ensure_commodity_climate(db)


@app.post("/jobs/ingest-commodities")
def job_ingest_commodities(
    days: int = Query(400, ge=60, le=800),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    n = ingest_commodities(db, days=days)
    return {"commodity_bars_upserted": n}


@app.get("/sectors/heatmap")
def sectors_heatmap(
    cap: str = Query("ALL", description="ALL or MID,SMALL,LARGE"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_sector_heatmap(db, cap=cap)


@app.get("/ath")
def ath_leaders(
    cap: str = Query("ALL", description="ALL or MID,SMALL,LARGE"),
    near_pct: float = Query(3.0, ge=0.1, le=15),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """All-time high names across the stock market (full history in DB)."""
    return compute_ath_screen(db, cap=cap, near_pct=near_pct)


@app.get("/index/{symbol}/ohlcv")
def index_ohlcv(
    symbol: str,
    days: int = Query(252, ge=60, le=800),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Index EOD + SMAs for Nifty trend education charts."""
    sym = symbol.upper().replace(" ", "")
    aliases = {
        "NIFTY": "NIFTY50",
        "NIFTY50": "NIFTY50",
        "^NSEI": "NIFTY50",
        "GOLD": "GOLD",
        "SILVER": "SILVER",
        "GOLDBEES": "GOLD",
        "SILVERBEES": "SILVER",
    }
    index_symbol = aliases.get(sym, sym)
    bars = list(
        db.scalars(
            select(IndexBar)
            .where(IndexBar.index_symbol == index_symbol)
            .order_by(IndexBar.trade_date.desc())
            .limit(days + 220)
        ).all()
    )
    if not bars:
        raise HTTPException(404, f"No index bars for {index_symbol}")
    bars = list(reversed(bars))
    df = pd.DataFrame(
        [
            {
                "trade_date": b.trade_date,
                "open": b.open,
                "high": b.high,
                "low": b.low,
                "close": b.close,
                "volume": b.volume,
            }
            for b in bars
        ]
    ).set_index("trade_date")
    enriched = enrich_ohlcv(df).tail(days)
    out_bars: list[dict[str, Any]] = []
    for td, row in enriched.iterrows():
        d = td.isoformat() if hasattr(td, "isoformat") else str(td)
        out_bars.append(
            {
                "date": d,
                "open": float(row["open"]),
                "high": float(row["high"]),
                "low": float(row["low"]),
                "close": float(row["close"]),
                "volume": float(row["volume"]),
                "sma50": float(row["sma50"]) if pd.notna(row["sma50"]) else None,
                "sma150": float(row["sma150"]) if pd.notna(row["sma150"]) else None,
                "sma200": float(row["sma200"]) if pd.notna(row["sma200"]) else None,
                "high52w": float(row["high_52w"]) if pd.notna(row["high_52w"]) else None,
                "low52w": float(row["low_52w"]) if pd.notna(row["low_52w"]) else None,
            }
        )
    last = out_bars[-1] if out_bars else None
    return {
        "symbol": index_symbol,
        "name": index_symbol,
        "bars": out_bars,
        "levels": {
            "sma50": last["sma50"] if last else None,
            "sma150": last["sma150"] if last else None,
            "sma200": last["sma200"] if last else None,
            "high52w": last["high52w"] if last else None,
            "low52w": last["low52w"] if last else None,
            "last": last["close"] if last else None,
        },
    }


@app.get("/ohlcv/{symbol}")
def ohlcv(
    symbol: str,
    days: int = Query(252, ge=60, le=800),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """EOD bars + SMA overlays for charting (Minervini Trend Template MAs)."""
    stock = db.scalar(select(Stock).where(Stock.symbol == symbol.upper()))
    if not stock:
        # Allow screener symbol even if stock row missing — try symbol match on bars via join
        raise HTTPException(404, f"Unknown symbol {symbol}")

    bars = list(
        db.scalars(
            select(PriceBar)
            .where(PriceBar.stock_id == stock.id)
            .order_by(PriceBar.trade_date.desc())
            .limit(days + 220)  # pad so SMA200 is warm near window start
        ).all()
    )
    if not bars:
        raise HTTPException(404, f"No price bars for {symbol}")

    bars = list(reversed(bars))
    df = pd.DataFrame(
        [
            {
                "trade_date": b.trade_date,
                "open": b.open,
                "high": b.high,
                "low": b.low,
                "close": b.close,
                "volume": b.volume,
            }
            for b in bars
        ]
    ).set_index("trade_date")
    enriched = enrich_ohlcv(df).tail(days)

    out_bars: list[dict[str, Any]] = []
    for td, row in enriched.iterrows():
        d = td.isoformat() if hasattr(td, "isoformat") else str(td)
        out_bars.append(
            {
                "date": d,
                "open": float(row["open"]),
                "high": float(row["high"]),
                "low": float(row["low"]),
                "close": float(row["close"]),
                "volume": float(row["volume"]),
                "sma50": float(row["sma50"]) if pd.notna(row["sma50"]) else None,
                "sma150": float(row["sma150"]) if pd.notna(row["sma150"]) else None,
                "sma200": float(row["sma200"]) if pd.notna(row["sma200"]) else None,
                "high52w": float(row["high_52w"]) if pd.notna(row["high_52w"]) else None,
                "low52w": float(row["low_52w"]) if pd.notna(row["low_52w"]) else None,
            }
        )

    last = out_bars[-1] if out_bars else None
    return {
        "symbol": stock.symbol,
        "name": stock.name,
        "bars": out_bars,
        "levels": {
            "sma50": last["sma50"] if last else None,
            "sma150": last["sma150"] if last else None,
            "sma200": last["sma200"] if last else None,
            "high52w": last["high52w"] if last else None,
            "low52w": last["low52w"] if last else None,
            "last": last["close"] if last else None,
        },
    }


@app.get("/settings")
def get_settings(db: Session = Depends(get_db)) -> dict[str, Any]:
    row = db.scalar(select(AppSettings).where(AppSettings.key == "trading"))
    if not row:
        return DEFAULT_SETTINGS
    return {**DEFAULT_SETTINGS, **row.value}


@app.put("/settings")
def put_settings(body: SettingsBody, db: Session = Depends(get_db)) -> dict[str, Any]:
    row = db.scalar(select(AppSettings).where(AppSettings.key == "trading"))
    value = body.model_dump()
    if row:
        row.value = value
    else:
        db.add(AppSettings(key="trading", value=value))
    db.commit()
    return value


@app.post("/jobs/seed")
def job_seed(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Prefer live NSE Nifty 500 + F&O lots; fall back to bundled seed if NSE fails."""
    try:
        return {"source": "nse", **sync_all_nse_meta(db)}
    except Exception as exc:
        logger.exception("NSE sync failed — using bundled seed")
        return {"source": "fallback_seed", "added": seed_stocks(db), "error": str(exc)}


@app.post("/jobs/sync-nse")
def job_sync_nse(db: Session = Depends(get_db)) -> dict[str, Any]:
    return sync_all_nse_meta(db)


@app.post("/jobs/sync-cap-segments")
def job_sync_cap_segments(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Refresh Midcap 150 / Smallcap 250 tags from NSE."""
    return sync_cap_segments(db)


@app.post("/jobs/sync-fno-lots")
def job_sync_fno_lots(db: Session = Depends(get_db)) -> dict[str, Any]:
    return sync_fno_lots(db)


@app.get("/fno/{symbol}")
def fno_meta(symbol: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Live-backed F&O metadata: NSE lot size + last equity price from DB."""
    stock = db.scalar(select(Stock).where(Stock.symbol == symbol.upper()))
    if not stock:
        raise HTTPException(404, f"Unknown symbol {symbol}")

    # Prefer latest screener LTP; else last bar close
    screen = db.scalar(
        select(ScreenerResult)
        .where(ScreenerResult.symbol == stock.symbol)
        .order_by(ScreenerResult.as_of.desc())
        .limit(1)
    )
    last_bar = db.scalar(
        select(PriceBar)
        .where(PriceBar.stock_id == stock.id)
        .order_by(PriceBar.trade_date.desc())
        .limit(1)
    )
    last_price = screen.ltp if screen else (last_bar.close if last_bar else None)

    option = None
    if last_price and stock.is_fno:
        option = fetch_option_atm_premium(stock.symbol, float(last_price))

    return {
        "symbol": stock.symbol,
        "name": stock.name,
        "isFno": stock.is_fno,
        "lotSize": stock.fno_lot_size,
        "lotUpdatedAt": stock.lot_updated_at.isoformat() if stock.lot_updated_at else None,
        "lotSource": "NSE fo_mktlots.csv" if stock.fno_lot_size else None,
        "lastPrice": last_price,
        "priceSource": "screener" if screen else ("ohlcv" if last_bar else None),
        "optionAtm": option,
    }


@app.post("/jobs/ingest")
def job_ingest(days: int = 400, db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_stocks(db)
    eq = ingest_equities(db, days=days)
    ix = ingest_indices(db, days=days)
    return {"equities": eq, "index_bars": ix}


@app.post("/jobs/market-health")
def job_market_health(db: Session = Depends(get_db)) -> dict[str, Any]:
    snap = run_market_health_pipeline(db)
    return {
        "asOf": snap.as_of.isoformat(),
        "marketState": snap.market_state,
        "rationale": snap.rationale,
    }


@app.post("/jobs/screener")
def job_screener(db: Session = Depends(get_db)) -> dict[str, Any]:
    rows = run_screener_pipeline(db)
    return {"count": len(rows)}


@app.get("/data/freshness")
def freshness(db: Session = Depends(get_db)) -> dict[str, Any]:
    return data_freshness(db)


@app.post("/jobs/refresh-today")
def job_refresh_today(db: Session = Depends(get_db)) -> dict[str, Any]:
    """
    Always pull the latest available session through today (IST):
    NSE meta → recent OHLCV → market health → screener.
    """
    today = today_ist()
    nse_meta: dict[str, Any]
    try:
        nse_meta = sync_all_nse_meta(db)
    except Exception as exc:
        logger.exception("NSE meta sync failed during refresh-today")
        nse_meta = {"error": str(exc), "fallback": seed_stocks(db)}

    # 400 calendar-ish days for indicators, ending today IST
    eq = ingest_equities(db, days=400)
    ix = ingest_indices(db, days=400)
    snap = run_market_health_pipeline(db)
    rows = run_screener_pipeline(db)
    fresh = data_freshness(db)
    return {
        "todayIst": today.isoformat(),
        "nse": nse_meta,
        "equities": eq,
        "indexBars": ix,
        "marketAsOf": snap.as_of.isoformat(),
        "marketState": snap.market_state,
        "screenerCount": len(rows),
        "screenerAsOf": fresh.get("latestScreener"),
        "freshness": fresh,
    }


@app.post("/jobs/run-daily")
def job_run_daily(days: int = 30, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Incremental daily job: refresh through today IST + recompute screens."""
    return job_refresh_today(db)
