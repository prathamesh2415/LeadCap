from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Literal

import pandas as pd

from app.analytics.indicators import (
    enrich_ohlcv,
    higher_highs_higher_lows,
    lower_highs_lower_lows,
    slope_up,
)
from app.criteria import load_criteria
from app.data.provider import COMMODITY_LABELS

MarketState = Literal[
    "CONFIRMED_UPTREND",
    "UPTREND_UNDER_PRESSURE",
    "RALLY_ATTEMPT",
    "CORRECTION",
]

TrendStage = Literal[1, 2, 3, 4]

STAGE_LABEL = {
    1: "Stage 1 — Basing",
    2: "Stage 2 — Advancing",
    3: "Stage 3 — Topping",
    4: "Stage 4 — Declining",
}


@dataclass
class IndexStageResult:
    index_symbol: str
    stage: TrendStage
    label: str
    price: float
    sma50: float | None
    sma200: float | None
    sma50_rising: bool
    sma200_rising: bool
    hh_hl: bool
    lh_ll: bool


@dataclass
class MarketHealthResult:
    market_state: MarketState
    rationale: list[str]
    indices: list[IndexStageResult]
    commodities: list[IndexStageResult]
    pct_above_sma50: float | None
    pct_above_sma200: float | None
    advance_decline_daily: float | None
    advance_decline_10d: float | None
    new_highs: int | None
    new_lows: int | None
    distribution_days: int
    follow_through: bool
    follow_through_detail: str | None

    def to_payload(self) -> dict[str, Any]:
        return {
            "market_state": self.market_state,
            "rationale": self.rationale,
            "indices": [asdict(i) for i in self.indices],
            "commodities": [asdict(c) for c in self.commodities],
            "breadth": {
                "pct_above_sma50": self.pct_above_sma50,
                "pct_above_sma200": self.pct_above_sma200,
                "advance_decline_daily": self.advance_decline_daily,
                "advance_decline_10d": self.advance_decline_10d,
                "new_highs": self.new_highs,
                "new_lows": self.new_lows,
            },
            "distribution_days": self.distribution_days,
            "follow_through": self.follow_through,
            "follow_through_detail": self.follow_through_detail,
        }


def _stage_results(
    frames: dict[str, pd.DataFrame],
    *,
    commodity: bool = False,
) -> list[IndexStageResult]:
    out: list[IndexStageResult] = []
    for sym, df in frames.items():
        if df is None or df.empty or len(df) < 200:
            continue
        stage, meta = classify_stage(df)
        if commodity:
            metal = COMMODITY_LABELS.get(sym, sym)
            label = f"{metal} · {STAGE_LABEL[stage]}"
        else:
            label = STAGE_LABEL[stage]
        out.append(
            IndexStageResult(
                index_symbol=sym,
                stage=stage,
                label=label,
                price=meta["price"],
                sma50=meta["sma50"],
                sma200=meta["sma200"],
                sma50_rising=meta["sma50_rising"],
                sma200_rising=meta["sma200_rising"],
                hh_hl=meta["hh_hl"],
                lh_ll=meta["lh_ll"],
            )
        )
    return out


def classify_stage(df: pd.DataFrame) -> tuple[TrendStage, dict[str, Any]]:
    enriched = enrich_ohlcv(df)
    row = enriched.iloc[-1]
    close = float(row["close"])
    sma50 = float(row["sma50"]) if pd.notna(row["sma50"]) else None
    sma200 = float(row["sma200"]) if pd.notna(row["sma200"]) else None
    sma50_rising = slope_up(enriched["sma50"], 10) if sma50 is not None else False
    sma200_rising = slope_up(enriched["sma200"], 22) if sma200 is not None else False
    hh_hl = higher_highs_higher_lows(enriched["close"])
    lh_ll = lower_highs_lower_lows(enriched["close"])

    meta = {
        "price": close,
        "sma50": sma50,
        "sma200": sma200,
        "sma50_rising": sma50_rising,
        "sma200_rising": sma200_rising,
        "hh_hl": hh_hl,
        "lh_ll": lh_ll,
    }

    if sma50 is None or sma200 is None:
        return 1, meta

    # Stage 2: above both MAs, 50>200, rising structure
    if close > sma50 > sma200 and sma50_rising and (hh_hl or sma200_rising):
        return 2, meta
    # Stage 4: below both, falling
    if close < sma50 < sma200 and (lh_ll or not sma200_rising):
        return 4, meta
    # Stage 3: still elevated but weakening (price < 50 but > 200, or 50 rolling over)
    if close > sma200 and (close < sma50 or not sma50_rising):
        return 3, meta
    # Stage 1: basing / recovery
    return 1, meta


def count_distribution_days(index_df: pd.DataFrame, lookback: int) -> int:
    """Down day on higher volume than prior day — O'Neil/Minervini-style."""
    df = index_df.tail(lookback + 1).copy()
    if len(df) < 2:
        return 0
    count = 0
    for i in range(1, len(df)):
        prev, cur = df.iloc[i - 1], df.iloc[i]
        down = float(cur["close"]) < float(prev["close"])
        higher_vol = float(cur["volume"]) > float(prev["volume"])
        if down and higher_vol:
            count += 1
    return count


def detect_follow_through(
    index_df: pd.DataFrame,
    min_pct: float,
    min_rally_day: int,
) -> tuple[bool, str | None]:
    """
    After a correction-like drop, flag a strong up day on higher volume
    on day 4+ of an attempted rally (simplified rule).
    """
    if len(index_df) < 30:
        return False, None

    closes = index_df["close"].astype(float)
    volumes = index_df["volume"].astype(float)

    # Find recent swing low within last 25 sessions
    window = closes.iloc[-25:]
    low_idx = window.idxmin()
    # position within full frame
    pos = index_df.index.get_loc(low_idx)
    if isinstance(pos, slice):
        return False, None
    days_since_low = len(index_df) - 1 - int(pos)
    if days_since_low < min_rally_day:
        return False, f"Rally day {days_since_low} (< {min_rally_day}) since swing low"

    today = index_df.iloc[-1]
    prev = index_df.iloc[-2]
    pct = (float(today["close"]) / float(prev["close"]) - 1.0) * 100.0
    vol_up = float(today["volume"]) > float(prev["volume"])
    if pct >= min_pct and vol_up and days_since_low >= min_rally_day:
        return True, f"Day {days_since_low} rally: +{pct:.2f}% on higher volume"
    return False, None


def compute_breadth(stock_frames: dict[str, pd.DataFrame]) -> dict[str, float | int | None]:
    above50 = 0
    above200 = 0
    usable = 0
    advances = 0
    declines = 0
    new_highs = 0
    new_lows = 0
    adv_10 = 0
    dec_10 = 0

    for _sym, df in stock_frames.items():
        if df is None or len(df) < 200:
            continue
        enriched = enrich_ohlcv(df)
        row = enriched.iloc[-1]
        if pd.isna(row["sma50"]) or pd.isna(row["sma200"]):
            continue
        usable += 1
        close = float(row["close"])
        if close > float(row["sma50"]):
            above50 += 1
        if close > float(row["sma200"]):
            above200 += 1
        if len(enriched) >= 2:
            prev = float(enriched["close"].iloc[-2])
            if close > prev:
                advances += 1
            elif close < prev:
                declines += 1
        if len(enriched) >= 11:
            c0 = float(enriched["close"].iloc[-11])
            if close > c0:
                adv_10 += 1
            elif close < c0:
                dec_10 += 1
        if pd.notna(row["high_52w"]) and close >= float(row["high_52w"]) * 0.999:
            new_highs += 1
        if pd.notna(row["low_52w"]) and close <= float(row["low_52w"]) * 1.001:
            new_lows += 1

    if usable == 0:
        return {
            "pct_above_sma50": None,
            "pct_above_sma200": None,
            "advance_decline_daily": None,
            "advance_decline_10d": None,
            "new_highs": None,
            "new_lows": None,
        }

    return {
        "pct_above_sma50": round(100.0 * above50 / usable, 2),
        "pct_above_sma200": round(100.0 * above200 / usable, 2),
        "advance_decline_daily": round(advances / max(declines, 1), 3),
        "advance_decline_10d": round(adv_10 / max(dec_10, 1), 3),
        "new_highs": new_highs,
        "new_lows": new_lows,
    }


def compose_market_state(
    nifty_stage: TrendStage,
    distribution_days: int,
    breadth: dict[str, float | int | None],
    follow_through: bool,
) -> tuple[MarketState, list[str]]:
    cfg = load_criteria()["marketHealth"]
    reasons: list[str] = []
    pct50 = breadth.get("pct_above_sma50")
    pct200 = breadth.get("pct_above_sma200")
    nh = breadth.get("new_highs")
    nl = breadth.get("new_lows")

    reasons.append(f"Nifty 50 stage: {STAGE_LABEL[nifty_stage]}")
    reasons.append(
        f"Distribution days: {distribution_days} in last "
        f"{cfg['distributionLookbackSessions']} sessions"
    )
    if pct50 is not None:
        reasons.append(f"Breadth: {pct50:.1f}% above 50-DMA, {pct200:.1f}% above 200-DMA")
    if nh is not None and nl is not None:
        reasons.append(f"New 52w highs/lows: {nh}/{nl}")

    # Correction first
    if nifty_stage == 4 or (
        distribution_days >= cfg["distributionDangerCount"]
        and (pct50 is not None and pct50 < cfg["breadthWeakPct"])
    ):
        reasons.append("Market State → Correction (Stage 4 or heavy distribution + weak breadth)")
        return "CORRECTION", reasons

    if nifty_stage == 1 or (nifty_stage == 3 and follow_through):
        if follow_through:
            reasons.append("Follow-through day flagged — Rally Attempt watch")
        else:
            reasons.append("Market State → Rally Attempt / basing")
        return "RALLY_ATTEMPT", reasons

    under_pressure = (
        distribution_days >= cfg["distributionWarnCount"]
        or (pct50 is not None and pct50 < cfg["breadthStrongPct"])
        or nifty_stage == 3
    )
    if nifty_stage == 2 and under_pressure:
        reasons.append("Stage 2 intact but pressure from distribution/breadth → reduce size")
        return "UPTREND_UNDER_PRESSURE", reasons

    if nifty_stage == 2:
        reasons.append("Confirmed Stage 2 with acceptable breadth/distribution")
        return "CONFIRMED_UPTREND", reasons

    reasons.append("Defaulting to Rally Attempt — wait for clearer Stage 2")
    return "RALLY_ATTEMPT", reasons


def compute_market_health(
    index_frames: dict[str, pd.DataFrame],
    stock_frames: dict[str, pd.DataFrame],
    commodity_frames: dict[str, pd.DataFrame] | None = None,
) -> MarketHealthResult:
    cfg = load_criteria()["marketHealth"]
    indices = _stage_results(index_frames, commodity=False)
    commodities = _stage_results(commodity_frames or {}, commodity=True)
    nifty_stage: TrendStage = 1
    for ix in indices:
        if ix.index_symbol == "NIFTY50":
            nifty_stage = ix.stage
            break

    nifty = index_frames.get("NIFTY50")
    dist = 0
    ft = False
    ft_detail = None
    if nifty is not None and not nifty.empty:
        dist = count_distribution_days(nifty, cfg["distributionLookbackSessions"])
        ft, ft_detail = detect_follow_through(
            nifty,
            min_pct=cfg["followThroughMinPct"],
            min_rally_day=cfg["followThroughMinRallyDay"],
        )

    breadth = compute_breadth(stock_frames)
    state, rationale = compose_market_state(nifty_stage, dist, breadth, ft)
    if ft and ft_detail:
        rationale.append(f"Follow-through: {ft_detail}")

    return MarketHealthResult(
        market_state=state,
        rationale=rationale,
        indices=indices,
        commodities=commodities,
        pct_above_sma50=breadth["pct_above_sma50"],  # type: ignore[arg-type]
        pct_above_sma200=breadth["pct_above_sma200"],  # type: ignore[arg-type]
        advance_decline_daily=breadth["advance_decline_daily"],  # type: ignore[arg-type]
        advance_decline_10d=breadth["advance_decline_10d"],  # type: ignore[arg-type]
        new_highs=breadth["new_highs"],  # type: ignore[arg-type]
        new_lows=breadth["new_lows"],  # type: ignore[arg-type]
        distribution_days=dist,
        follow_through=ft,
        follow_through_detail=ft_detail,
    )
