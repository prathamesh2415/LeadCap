"""All-time high leaders across the stock market."""

from __future__ import annotations

from typing import Any

import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import PriceBar, ScreenerResult, Stock
from app.services.pipelines import _bars_to_frame


def compute_ath_screen(
    db: Session,
    *,
    cap: str = "ALL",
    near_pct: float = 3.0,
    at_tolerance_pct: float = 0.15,
) -> dict[str, Any]:
    """
    Stocks at or near all-time high using full stored history (not just 52w).
    """
    allowed = {c.strip().upper() for c in (cap or "ALL").split(",") if c.strip()}
    if "ALL" in allowed or "*" in allowed:
        allowed = {"MID", "SMALL", "LARGE", "UNKNOWN"}

    stocks = list(db.scalars(select(Stock).where(Stock.is_active.is_(True))).all())
    stocks = [s for s in stocks if (s.cap_segment or "UNKNOWN").upper() in allowed]

    # Latest screener meta (RS / trend) when available
    latest_as_of = db.scalar(
        select(ScreenerResult.as_of).order_by(ScreenerResult.as_of.desc()).limit(1)
    )
    screen_by_sym: dict[str, ScreenerResult] = {}
    if latest_as_of:
        for r in db.scalars(
            select(ScreenerResult).where(ScreenerResult.as_of == latest_as_of)
        ).all():
            screen_by_sym[r.symbol] = r

    rows_out: list[dict[str, Any]] = []
    for stock in stocks:
        bars = list(
            db.scalars(
                select(PriceBar)
                .where(PriceBar.stock_id == stock.id)
                .order_by(PriceBar.trade_date.asc())
            ).all()
        )
        frame = _bars_to_frame(bars)
        if frame is None or frame.empty or len(frame) < 60:
            continue

        ath = float(frame["high"].max())
        if ath <= 0:
            continue
        last = frame.iloc[-1]
        close = float(last["close"])
        day_high = float(last["high"])
        trade_date = frame.index[-1]
        as_of = trade_date if hasattr(trade_date, "isoformat") else pd.Timestamp(trade_date).date()

        pct_from_ath = ((close / ath) - 1.0) * 100.0
        at_ath = pct_from_ath >= -at_tolerance_pct or day_high >= ath * (1 - at_tolerance_pct / 100)
        near_ath = pct_from_ath >= -near_pct

        if not near_ath:
            continue

        screen = screen_by_sym.get(stock.symbol)
        rows_out.append(
            {
                "symbol": stock.symbol,
                "name": stock.name,
                "sector": stock.sector or (screen.sector if screen else None),
                "capSegment": stock.cap_segment or "UNKNOWN",
                "ltp": round(close, 2),
                "ath": round(ath, 2),
                "pctFromAth": round(pct_from_ath, 2),
                "atAth": at_ath,
                "asOf": as_of.isoformat() if hasattr(as_of, "isoformat") else str(as_of),
                "barsUsed": len(frame),
                "rsRating": round(screen.rs_rating, 1) if screen else None,
                "trendScore": screen.trend_score if screen else None,
                "pctFrom52wHigh": round(screen.pct_from_52w_high, 2) if screen else None,
                "isFno": bool(stock.is_fno),
            }
        )

    rows_out.sort(key=lambda r: (not r["atAth"], r["pctFromAth"]), reverse=False)
    # Prefer closest to ATH first among atAth, then near
    rows_out.sort(key=lambda r: (-int(r["atAth"]), -r["pctFromAth"]))

    at_count = sum(1 for r in rows_out if r["atAth"])
    return {
        "asOf": rows_out[0]["asOf"] if rows_out else None,
        "capFilter": ",".join(sorted(allowed)),
        "nearPct": near_pct,
        "atAthCount": at_count,
        "nearAthCount": len(rows_out),
        "segmentNote": "All-time highs across the NSE stock market — Minervini-style leadership.",
        "rows": rows_out,
    }
