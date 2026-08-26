from __future__ import annotations

import logging
from datetime import date

import pandas as pd
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.analytics.indicators import weighted_rs_score
from app.analytics.market_health import compute_market_health
from app.analytics.trend_template import evaluate_trend_template, rank_rs_ratings
from app.analytics.vcp import detect_vcp
from app.data.provider import COMMODITY_SYMBOLS, EQUITY_INDEX_SYMBOLS
from app.models import IndexBar, MarketHealthSnapshot, PriceBar, ScreenerResult, SignalLog, Stock
from app.timeutil import is_stale, today_ist

logger = logging.getLogger(__name__)


def _bars_to_frame(bars: list[PriceBar] | list[IndexBar]) -> pd.DataFrame:
    if not bars:
        return pd.DataFrame()
    rows = [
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
    df = pd.DataFrame(rows).sort_values("trade_date").set_index("trade_date")
    return df


def _latest_session(frames: dict[str, pd.DataFrame]) -> date:
    """Most recent bar date across the universe (current market session available)."""
    lasts: list[date] = []
    for frame in frames.values():
        if frame is None or frame.empty:
            continue
        last = frame.index[-1]
        lasts.append(last if isinstance(last, date) else pd.Timestamp(last).date())
    return max(lasts) if lasts else today_ist()


def load_stock_frames(db: Session) -> dict[str, pd.DataFrame]:
    stocks = list(db.scalars(select(Stock).where(Stock.is_active.is_(True))).all())
    out: dict[str, pd.DataFrame] = {}
    for stock in stocks:
        bars = list(
            db.scalars(
                select(PriceBar)
                .where(PriceBar.stock_id == stock.id)
                .order_by(PriceBar.trade_date.asc())
            ).all()
        )
        frame = _bars_to_frame(bars)
        if not frame.empty:
            out[stock.symbol] = frame
    return out


def _load_named_index_frames(db: Session, symbols: tuple[str, ...]) -> dict[str, pd.DataFrame]:
    out: dict[str, pd.DataFrame] = {}
    for sym in symbols:
        bars = list(
            db.scalars(
                select(IndexBar)
                .where(IndexBar.index_symbol == sym)
                .order_by(IndexBar.trade_date.asc())
            ).all()
        )
        frame = _bars_to_frame(bars)
        if not frame.empty:
            out[sym] = frame
    return out


def load_index_frames(db: Session) -> dict[str, pd.DataFrame]:
    return _load_named_index_frames(db, EQUITY_INDEX_SYMBOLS)


def load_commodity_frames(db: Session) -> dict[str, pd.DataFrame]:
    return _load_named_index_frames(db, COMMODITY_SYMBOLS)


def data_freshness(db: Session) -> dict:
    """Report how fresh stored OHLCV / screens are vs today IST."""
    today = today_ist()
    latest_bar = db.scalar(select(func.max(PriceBar.trade_date)))
    latest_index = db.scalar(select(func.max(IndexBar.trade_date)))
    latest_screen = db.scalar(select(func.max(ScreenerResult.as_of)))
    latest_health = db.scalar(select(func.max(MarketHealthSnapshot.as_of)))
    as_of = latest_bar or latest_index
    return {
        "todayIst": today.isoformat(),
        "latestPriceBar": latest_bar.isoformat() if latest_bar else None,
        "latestIndexBar": latest_index.isoformat() if latest_index else None,
        "latestScreener": latest_screen.isoformat() if latest_screen else None,
        "latestMarketHealth": latest_health.isoformat() if latest_health else None,
        "stale": is_stale(as_of),
        "message": (
            "Data looks current"
            if not is_stale(as_of)
            else "Data is stale — run Refresh today to pull the latest session"
        ),
    }


def run_market_health_pipeline(db: Session, as_of: date | None = None) -> MarketHealthSnapshot:
    stock_frames = load_stock_frames(db)
    index_frames = load_index_frames(db)
    commodity_frames = load_commodity_frames(db)
    result = compute_market_health(index_frames, stock_frames, commodity_frames)
    as_of = as_of or _latest_session({**stock_frames, **index_frames, **commodity_frames})

    existing = db.scalar(select(MarketHealthSnapshot).where(MarketHealthSnapshot.as_of == as_of))
    payload = result.to_payload()
    payload["as_of"] = as_of.isoformat()
    payload["today_ist"] = today_ist().isoformat()
    rationale = " | ".join(result.rationale)
    if existing:
        existing.market_state = result.market_state
        existing.rationale = rationale
        existing.payload = payload
        snap = existing
    else:
        snap = MarketHealthSnapshot(
            as_of=as_of,
            market_state=result.market_state,
            rationale=rationale,
            payload=payload,
        )
        db.add(snap)

    db.add(
        SignalLog(
            as_of=as_of,
            symbol=None,
            signal_type="MARKET_STATE",
            acted_on=False,
            payload=payload,
        )
    )
    db.commit()
    db.refresh(snap)
    return snap


def run_screener_pipeline(db: Session, as_of: date | None = None) -> list[ScreenerResult]:
    stocks = {
        s.symbol: s for s in db.scalars(select(Stock).where(Stock.is_active.is_(True))).all()
    }
    frames = load_stock_frames(db)
    as_of = as_of or _latest_session(frames)

    aligned: dict[str, pd.DataFrame] = {}
    for sym, frame in frames.items():
        if frame.empty:
            continue
        last = frame.index[-1]
        last_d = last if isinstance(last, date) else pd.Timestamp(last).date()
        if (as_of - last_d).days > 10:
            continue
        aligned[sym] = frame

    raw_rs: dict[str, float] = {}
    for sym, frame in aligned.items():
        raw_rs[sym] = weighted_rs_score(frame["close"])
    rs_map = rank_rs_ratings(raw_rs)

    results: list[ScreenerResult] = []
    db.execute(delete(ScreenerResult).where(ScreenerResult.as_of == as_of))

    for sym, frame in aligned.items():
        meta = stocks.get(sym)
        evaluated = evaluate_trend_template(
            sym,
            frame,
            rs_map.get(sym, 1.0),
            name=meta.name if meta else None,
            sector=meta.sector if meta else None,
        )
        if evaluated is None:
            continue
        vcp = detect_vcp(frame)
        vcp_payload = vcp.to_dict()
        row = ScreenerResult(
            as_of=as_of,
            symbol=evaluated.symbol,
            name=evaluated.name,
            sector=evaluated.sector,
            ltp=evaluated.ltp,
            rs_rating=evaluated.rs_rating,
            pct_from_52w_high=evaluated.pct_from_52w_high,
            pct_above_52w_low=evaluated.pct_above_52w_low,
            trend_score=evaluated.trend_score,
            volume_vs_50avg=evaluated.volume_vs_50avg,
            rules=[r.to_dict() for r in evaluated.rules],
            vcp=vcp_payload,
        )
        db.add(row)
        results.append(row)
        if evaluated.trend_score == 8:
            db.add(
                SignalLog(
                    as_of=as_of,
                    symbol=sym,
                    signal_type="TREND_TEMPLATE_PASS",
                    acted_on=False,
                    payload=evaluated.to_dict(),
                )
            )
        if vcp.status in {"WAIT", "BUY"} and evaluated.trend_score >= 7:
            db.add(
                SignalLog(
                    as_of=as_of,
                    symbol=sym,
                    signal_type=f"VCP_{vcp.status}",
                    acted_on=False,
                    payload=vcp_payload,
                )
            )

    db.commit()
    logger.info("Screener wrote %s rows for %s (today IST %s)", len(results), as_of, today_ist())
    return results
