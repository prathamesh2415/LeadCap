"""Commodity climate + day gainers/losers for Pulse (not Trend Template / watchlist)."""

from __future__ import annotations

from datetime import date
from typing import Any

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.analytics.market_health import STAGE_LABEL, classify_stage
from app.data.provider import COMMODITY_LABELS, COMMODITY_SYMBOLS
from app.models import PriceBar, Stock
from app.services.ingestion import ingest_commodities
from app.services.pipelines import load_commodity_frames


def _pct(a: float, b: float) -> float | None:
    if b == 0:
        return None
    return round((a / b - 1.0) * 100.0, 2)


def _commodity_stats(df: pd.DataFrame) -> dict[str, Any]:
    closes = df["close"].astype(float)
    price = float(closes.iloc[-1])
    day_chg = _pct(price, float(closes.iloc[-2])) if len(closes) >= 2 else None
    week_chg = _pct(price, float(closes.iloc[-6])) if len(closes) >= 6 else None
    month_chg = _pct(price, float(closes.iloc[-22])) if len(closes) >= 22 else None

    stage = 1
    sma50 = None
    sma200 = None
    sma50_rising = False
    sma200_rising = False
    if len(df) >= 200:
        stage, meta = classify_stage(df)
        sma50 = meta["sma50"]
        sma200 = meta["sma200"]
        sma50_rising = meta["sma50_rising"]
        sma200_rising = meta["sma200_rising"]

    vs50 = _pct(price, sma50) if sma50 else None
    vs200 = _pct(price, sma200) if sma200 else None

    if day_chg is not None and day_chg >= 1:
        vibe = "Firm today"
    elif day_chg is not None and day_chg <= -1:
        vibe = "Soft today"
    elif stage == 2:
        vibe = "Uptrend intact"
    elif stage == 4:
        vibe = "Downtrend — caution"
    else:
        vibe = "Sideways / mixed"

    return {
        "stage": stage,
        "stageLabel": STAGE_LABEL[stage],
        "price": round(price, 2),
        "sma50": round(sma50, 2) if sma50 is not None else None,
        "sma200": round(sma200, 2) if sma200 is not None else None,
        "sma50Rising": sma50_rising,
        "sma200Rising": sma200_rising,
        "dayChangePct": day_chg,
        "weekChangePct": week_chg,
        "monthChangePct": month_chg,
        "pctVsSma50": vs50,
        "pctVsSma200": vs200,
        "traderTake": vibe,
        "asOf": (
            closes.index[-1].isoformat()
            if hasattr(closes.index[-1], "isoformat")
            else str(closes.index[-1])
        ),
    }


def ensure_commodity_climate(db: Session) -> dict[str, Any]:
    """Lazy-ingest GOLD/SILVER if missing, then return trader-facing climate cards."""
    frames = load_commodity_frames(db)
    need = [s for s in COMMODITY_SYMBOLS if s not in frames or len(frames[s]) < 60]
    ingested = 0
    if need:
        ingested = ingest_commodities(db, days=400)
        frames = load_commodity_frames(db)

    items: list[dict[str, Any]] = []
    for sym in COMMODITY_SYMBOLS:
        df = frames.get(sym)
        if df is None or df.empty:
            items.append(
                {
                    "symbol": sym,
                    "name": COMMODITY_LABELS.get(sym, sym),
                    "available": False,
                    "traderTake": "Data unavailable — refresh worker ingest",
                }
            )
            continue
        stats = _commodity_stats(df)
        metal = COMMODITY_LABELS.get(sym, sym)
        items.append(
            {
                "symbol": sym,
                "name": metal,
                "available": True,
                "index_symbol": sym,
                "label": f"{metal} · {stats['stageLabel']}",
                **stats,
            }
        )

    return {
        "proxyNote": "INR ETF proxies (GOLDBEES / SILVERBEES) — track gold & silver trend for Indian traders",
        "ingestedBars": ingested,
        "items": items,
    }


def compute_day_movers(db: Session, limit: int = 8) -> dict[str, Any]:
    """
    Bull = top day gainers, Bear = top day losers across the equity universe.
    Not Trend Template / SEPA and not watchlist-based.
    """
    latest = db.scalar(select(func.max(PriceBar.trade_date)))
    if not latest:
        return {"asOf": None, "bulls": [], "bears": []}

    prev = db.scalar(
        select(func.max(PriceBar.trade_date)).where(PriceBar.trade_date < latest)
    )
    if not prev:
        return {"asOf": latest.isoformat(), "bulls": [], "bears": []}

    latest_bars = {
        b.stock_id: b
        for b in db.scalars(select(PriceBar).where(PriceBar.trade_date == latest)).all()
    }
    prev_bars = {
        b.stock_id: b
        for b in db.scalars(select(PriceBar).where(PriceBar.trade_date == prev)).all()
    }
    stocks = {
        s.id: s
        for s in db.scalars(select(Stock).where(Stock.is_active.is_(True))).all()
    }

    movers: list[dict[str, Any]] = []
    for stock_id, today in latest_bars.items():
        yday = prev_bars.get(stock_id)
        stock = stocks.get(stock_id)
        if not yday or not stock or float(yday.close) <= 0:
            continue
        chg = (float(today.close) / float(yday.close) - 1.0) * 100.0
        movers.append(
            {
                "symbol": stock.symbol,
                "name": stock.name,
                "sector": stock.sector,
                "ltp": round(float(today.close), 2),
                "dayChangePct": round(chg, 2),
                "prevClose": round(float(yday.close), 2),
            }
        )

    movers.sort(key=lambda r: r["dayChangePct"], reverse=True)
    bulls = movers[:limit]
    bears = list(reversed(movers[-limit:])) if movers else []
    # bears should be weakest first (most negative)
    bears.sort(key=lambda r: r["dayChangePct"])

    return {
        "asOf": latest.isoformat() if isinstance(latest, date) else str(latest),
        "prevSession": prev.isoformat() if isinstance(prev, date) else str(prev),
        "mode": "day_movers",
        "bulls": bulls,
        "bears": bears,
    }
