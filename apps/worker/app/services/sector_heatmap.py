"""Sector leadership / rally heatmap from latest Trend Template screen."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ScreenerResult, Stock


def _rally_label(score: float) -> str:
    if score >= 70:
        return "RALLY"
    if score >= 55:
        return "FOCUSED"
    if score >= 40:
        return "MIXED"
    return "WEAK"


def compute_sector_heatmap(
    db: Session,
    *,
    cap: str | None = "ALL",
    min_names: int = 3,
) -> dict[str, Any]:
    """
    Aggregate SEPA strength by sector across the stock market.

    Score blends: avg RS, % with Trend Template 8/8, % with RS≥80, % within 15% of 52w high.
    """
    latest = db.scalar(select(ScreenerResult.as_of).order_by(ScreenerResult.as_of.desc()).limit(1))
    if not latest:
        return {"asOf": None, "capFilter": cap, "sectors": [], "capSummary": []}

    rows = list(db.scalars(select(ScreenerResult).where(ScreenerResult.as_of == latest)).all())
    symbols = [r.symbol for r in rows]
    stocks = {
        s.symbol: s
        for s in db.scalars(select(Stock).where(Stock.symbol.in_(symbols))).all()
    } if symbols else {}

    allowed_caps: set[str] | None = None
    if cap and cap.upper() not in {"ALL", "*"}:
        allowed_caps = {c.strip().upper() for c in cap.split(",") if c.strip()}

    by_sector: dict[str, list[ScreenerResult]] = defaultdict(list)
    by_cap: dict[str, list[ScreenerResult]] = defaultdict(list)

    for r in rows:
        meta = stocks.get(r.symbol)
        seg = (meta.cap_segment if meta else None) or "UNKNOWN"
        by_cap[seg].append(r)
        if allowed_caps and seg not in allowed_caps:
            continue
        sector = (r.sector or (meta.sector if meta else None)) or "Unclassified"
        by_sector[sector].append(r)

    sectors_out: list[dict[str, Any]] = []
    for sector, items in by_sector.items():
        if len(items) < min_names:
            continue
        n = len(items)
        avg_rs = sum(i.rs_rating for i in items) / n
        pct_tt8 = 100.0 * sum(1 for i in items if i.trend_score >= 8) / n
        pct_rs80 = 100.0 * sum(1 for i in items if i.rs_rating >= 80) / n
        pct_near_high = 100.0 * sum(1 for i in items if i.pct_from_52w_high >= -15) / n
        # Weighted rally score 0–100
        score = 0.35 * avg_rs + 0.30 * pct_tt8 + 0.20 * pct_rs80 + 0.15 * pct_near_high
        leaders = sorted(
            [i for i in items if i.trend_score >= 8 and i.rs_rating >= 80],
            key=lambda x: (x.rs_rating, x.trend_score),
            reverse=True,
        )[:5]
        sectors_out.append(
            {
                "sector": sector,
                "count": n,
                "avgRs": round(avg_rs, 1),
                "pctTrendTemplate8": round(pct_tt8, 1),
                "pctRs80Plus": round(pct_rs80, 1),
                "pctNear52wHigh": round(pct_near_high, 1),
                "rallyScore": round(score, 1),
                "label": _rally_label(score),
                "leaders": [
                    {
                        "symbol": L.symbol,
                        "rsRating": round(L.rs_rating, 0),
                        "trendScore": L.trend_score,
                        "pctFrom52wHigh": round(L.pct_from_52w_high, 1),
                    }
                    for L in leaders
                ],
            }
        )

    sectors_out.sort(key=lambda s: s["rallyScore"], reverse=True)

    cap_summary: list[dict[str, Any]] = []
    for seg in ("MID", "SMALL", "LARGE", "UNKNOWN"):
        items = by_cap.get(seg, [])
        if not items:
            continue
        n = len(items)
        cap_summary.append(
            {
                "capSegment": seg,
                "count": n,
                "avgRs": round(sum(i.rs_rating for i in items) / n, 1),
                "passTrendTemplate8": sum(1 for i in items if i.trend_score >= 8),
                "pctTrendTemplate8": round(100.0 * sum(1 for i in items if i.trend_score >= 8) / n, 1),
                "highRs": sum(1 for i in items if i.rs_rating >= 80),
            }
        )

    return {
        "asOf": latest.isoformat(),
        "capFilter": cap or "ALL",
        "sectors": sectors_out,
        "capSummary": cap_summary,
        "focusNote": "Sector hitmap across the stock market — hot = rallying, cool = lagging.",
    }
