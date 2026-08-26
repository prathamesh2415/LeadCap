from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

import numpy as np
import pandas as pd

from app.analytics.indicators import days_sma_rising, enrich_ohlcv, weighted_rs_score
from app.criteria import load_criteria


@dataclass
class RuleResult:
    rule: int
    name: str
    passed: bool
    value: float | str | None
    threshold: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class TrendTemplateResult:
    symbol: str
    name: str | None
    sector: str | None
    ltp: float
    rs_rating: float
    pct_from_52w_high: float
    pct_above_52w_low: float
    trend_score: int
    volume_vs_50avg: float
    rules: list[RuleResult]
    rs_raw: float

    def to_dict(self) -> dict[str, Any]:
        return {
            "symbol": self.symbol,
            "name": self.name,
            "sector": self.sector,
            "ltp": self.ltp,
            "rsRating": round(self.rs_rating, 1),
            "pctFrom52wHigh": round(self.pct_from_52w_high, 2),
            "pctAbove52wLow": round(self.pct_above_52w_low, 2),
            "trendScore": self.trend_score,
            "volumeVs50Avg": round(self.volume_vs_50avg, 2),
            "rules": [r.to_dict() for r in self.rules],
        }


def evaluate_trend_template(
    symbol: str,
    df: pd.DataFrame,
    rs_rating: float,
    *,
    name: str | None = None,
    sector: str | None = None,
) -> TrendTemplateResult | None:
    cfg = load_criteria()["trendTemplate"]
    if df is None or len(df) < 200:
        return None

    enriched = enrich_ohlcv(df)
    row = enriched.iloc[-1]
    needed = ["sma50", "sma150", "sma200", "high_52w", "low_52w"]
    if any(pd.isna(row[c]) for c in needed):
        return None

    close = float(row["close"])
    sma50 = float(row["sma50"])
    sma150 = float(row["sma150"])
    sma200 = float(row["sma200"])
    high_52w = float(row["high_52w"])
    low_52w = float(row["low_52w"])
    vol_avg = float(row["vol_sma50"]) if pd.notna(row["vol_sma50"]) else np.nan
    volume_vs = float(row["volume"]) / vol_avg if vol_avg and not np.isnan(vol_avg) and vol_avg > 0 else 0.0

    sma200_up_days = days_sma_rising(enriched["sma200"], max_look=cfg["idealSma200UpDays"])
    pct_above_low = ((close / low_52w) - 1.0) * 100.0 if low_52w > 0 else 0.0
    pct_from_high = ((close / high_52w) - 1.0) * 100.0 if high_52w > 0 else 0.0

    rules = [
        RuleResult(
            1,
            "Price > 150-DMA and > 200-DMA",
            close > sma150 and close > sma200,
            round(close, 2),
            f"> {sma150:.2f} and > {sma200:.2f}",
        ),
        RuleResult(
            2,
            "150-DMA > 200-DMA",
            sma150 > sma200,
            round(sma150, 2),
            f"> {sma200:.2f}",
        ),
        RuleResult(
            3,
            "200-DMA trending up ≥ 1 month",
            sma200_up_days >= cfg["sma200MinUpDays"],
            sma200_up_days,
            f">= {cfg['sma200MinUpDays']} rising days",
        ),
        RuleResult(
            4,
            "50-DMA > 150-DMA and > 200-DMA",
            sma50 > sma150 and sma50 > sma200,
            round(sma50, 2),
            f"> {sma150:.2f} and > {sma200:.2f}",
        ),
        RuleResult(
            5,
            "Price > 50-DMA",
            close > sma50,
            round(close, 2),
            f"> {sma50:.2f}",
        ),
        RuleResult(
            6,
            f"Price ≥ {cfg['minPctAbove52wLow']}% above 52w low",
            pct_above_low >= cfg["minPctAbove52wLow"],
            round(pct_above_low, 2),
            f">= {cfg['minPctAbove52wLow']}%",
        ),
        RuleResult(
            7,
            f"Price within {cfg['maxPctBelow52wHigh']}% of 52w high",
            pct_from_high >= -cfg["maxPctBelow52wHigh"],
            round(pct_from_high, 2),
            f">= -{cfg['maxPctBelow52wHigh']}% from high",
        ),
        RuleResult(
            8,
            f"RS Rating ≥ {cfg['minRsRating']}",
            rs_rating >= cfg["minRsRating"],
            round(rs_rating, 1),
            f">= {cfg['minRsRating']}",
        ),
    ]

    score = sum(1 for r in rules if r.passed)
    rs_raw = weighted_rs_score(enriched["close"])

    return TrendTemplateResult(
        symbol=symbol,
        name=name,
        sector=sector,
        ltp=round(close, 2),
        rs_rating=rs_rating,
        pct_from_52w_high=pct_from_high,
        pct_above_52w_low=pct_above_low,
        trend_score=score,
        volume_vs_50avg=volume_vs,
        rules=rules,
        rs_raw=float(rs_raw) if not np.isnan(rs_raw) else 0.0,
    )


def rank_rs_ratings(raw_scores: dict[str, float]) -> dict[str, float]:
    """Map weighted returns to IBD-like 1–99 percentile ranks."""
    valid = {k: v for k, v in raw_scores.items() if v is not None and not np.isnan(v)}
    if not valid:
        return {k: 1.0 for k in raw_scores}
    series = pd.Series(valid)
    # percentile rank 0–1 → scale to 1–99
    ranks = series.rank(pct=True) * 98 + 1
    out = {k: float(ranks[k]) for k in ranks.index}
    for k in raw_scores:
        if k not in out:
            out[k] = 1.0
    return out
