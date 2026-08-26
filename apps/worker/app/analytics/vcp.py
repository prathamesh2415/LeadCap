"""Volatility Contraction Pattern (VCP) + pivot buy-point detector.

Practical Minervini-style rules (not discretionary chart art):
- Find successive pullbacks (swing high → swing low) that get tighter
- Final contraction depth must be small
- Pivot = high of the last contraction (buy only as price clears it)
- Stop = low of the last contraction
- Status: WAIT (under pivot) / BUY (at or just through) / EXTENDED (chased) / NONE
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Literal

import numpy as np
import pandas as pd

from app.criteria import load_criteria

VcpStatus = Literal["NONE", "WAIT", "BUY", "EXTENDED"]


@dataclass
class VcpResult:
    status: VcpStatus
    pivot: float | None
    stop: float | None
    contractions: int
    contraction_pcts: list[float]
    volume_dry_up: bool
    pct_past_pivot: float | None
    plain: str
    reasons: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "status": self.status,
            "pivot": None if self.pivot is None else round(float(self.pivot), 2),
            "stop": None if self.stop is None else round(float(self.stop), 2),
            "contractions": self.contractions,
            "contractionPcts": [round(p, 1) for p in self.contraction_pcts],
            "volumeDryUp": self.volume_dry_up,
            "pctPastPivot": (
                None if self.pct_past_pivot is None else round(float(self.pct_past_pivot), 2)
            ),
            "plain": self.plain,
            "reasons": self.reasons,
        }


def _none(plain: str, reasons: list[str] | None = None) -> VcpResult:
    return VcpResult(
        status="NONE",
        pivot=None,
        stop=None,
        contractions=0,
        contraction_pcts=[],
        volume_dry_up=False,
        pct_past_pivot=None,
        plain=plain,
        reasons=reasons or [plain],
    )


def _swing_indices(series: pd.Series, kind: str, window: int = 4) -> list[int]:
    """Local extrema: value is max/min in a ±window neighborhood."""
    vals = series.to_numpy(dtype=float)
    n = len(vals)
    out: list[int] = []
    for i in range(window, n - window):
        chunk = vals[i - window : i + window + 1]
        if kind == "high" and vals[i] >= np.nanmax(chunk) and np.isfinite(vals[i]):
            out.append(i)
        elif kind == "low" and vals[i] <= np.nanmin(chunk) and np.isfinite(vals[i]):
            out.append(i)
    return out


def _pair_contractions(
    highs: list[tuple[int, float]],
    lows: list[tuple[int, float]],
) -> list[tuple[float, float, float, int, int]]:
    """Return (depth_pct, pivot_high, trough_low, high_idx, low_idx) chronologically."""
    contractions: list[tuple[float, float, float, int, int]] = []
    low_i = 0
    for h_idx, h_px in highs:
        while low_i < len(lows) and lows[low_i][0] <= h_idx:
            low_i += 1
        if low_i >= len(lows):
            break
        l_idx, l_px = lows[low_i]
        if l_px >= h_px or h_px <= 0:
            continue
        depth = (h_px - l_px) / h_px * 100.0
        if 1.5 <= depth <= 45.0:
            contractions.append((depth, h_px, l_px, h_idx, l_idx))
            low_i += 1
    return contractions


def detect_vcp(df: pd.DataFrame) -> VcpResult:
    cfg = load_criteria()["vcp"]
    min_c = int(cfg.get("minContractions", 2))
    final_max = float(cfg.get("finalContractionMaxPct", 10))
    dry_max = float(cfg.get("volumeDryUpVsAvg", 0.7))
    chase_max = float(cfg.get("chaseMaxPctPastPivot", 5))
    lookback = int(cfg.get("lookbackBars", 90))
    swing_w = int(cfg.get("swingWindow", 4))

    if df is None or len(df) < max(60, lookback // 2):
        return _none("Not enough price history to judge a pivot yet.")

    window = df.tail(lookback).copy()
    if len(window) < 40:
        return _none("Not enough recent bars for a VCP.")

    high = window["high"].astype(float)
    low = window["low"].astype(float)
    close = float(window["close"].iloc[-1])
    vol = window["volume"].astype(float)

    hi_idx = _swing_indices(high, "high", window=swing_w)
    lo_idx = _swing_indices(low, "low", window=swing_w)
    highs = [(i, float(high.iloc[i])) for i in hi_idx]
    lows = [(i, float(low.iloc[i])) for i in lo_idx]

    all_c = _pair_contractions(highs, lows)
    if len(all_c) < min_c:
        return _none(
            "No clear VCP yet — pullbacks are not contracting into a tight base.",
            ["Need at least two tighter pullbacks before a buy point is real."],
        )

    # Prefer the most recent sequence that is contracting overall
    best: list[tuple[float, float, float, int, int]] | None = None
    for end in range(len(all_c), min_c - 1, -1):
        for start in range(0, end - min_c + 1):
            seq = all_c[start:end]
            if len(seq) < min_c:
                continue
            depths = [c[0] for c in seq]
            # each contraction should be smaller (or nearly) than the prior
            ok = all(depths[i] <= depths[i - 1] * 1.05 for i in range(1, len(depths)))
            if not ok:
                continue
            if depths[-1] > final_max:
                continue
            # keep the latest ending sequence
            if best is None or seq[-1][3] >= best[-1][3]:
                best = seq

    if best is None:
        # Fall back: last N contractions if final is tight enough even if not perfectly ordered
        tail = all_c[-min_c:]
        depths = [c[0] for c in tail]
        if depths[-1] > final_max:
            return _none(
                f"Last pullback is still wide ({depths[-1]:.1f}%) — wait for a tighter base.",
                [
                    f"Final contraction needs to be ≤ {final_max:.0f}% before a clean pivot.",
                    "Wide bases mean more risk if you are wrong.",
                ],
            )
        best = tail

    depths = [c[0] for c in best]
    last = best[-1]
    pivot = float(last[1])
    stop = float(last[2]) * 0.995  # tiny buffer under the trough
    if stop >= pivot or pivot <= 0:
        return _none("Invalid pivot/stop levels — skipping.")

    pct_past = (close - pivot) / pivot * 100.0

    # Volume dry-up in the last ~5 sessions of the base vs 50-day avg
    vol_sma50 = vol.rolling(50, min_periods=20).mean()
    recent_vol = float(vol.tail(5).mean())
    avg_vol = float(vol_sma50.iloc[-1]) if pd.notna(vol_sma50.iloc[-1]) else float(vol.mean())
    volume_dry_up = bool(avg_vol > 0 and recent_vol / avg_vol <= dry_max)

    depth_txt = " → ".join(f"{d:.0f}%" for d in depths)
    reasons = [
        f"{len(best)} contractions getting tighter ({depth_txt}).",
        f"Pivot (buy point) ₹{pivot:.2f}; stop if wrong ₹{stop:.2f}.",
    ]
    if volume_dry_up:
        reasons.append("Volume dried up in the base — sellers are quieting down.")
    else:
        reasons.append("Volume has not fully dried up yet — prefer confirmation on the break.")

    if pct_past > chase_max:
        plain = (
            f"Extended — already {pct_past:.1f}% past the pivot. Do not chase; wait for a new base."
        )
        status: VcpStatus = "EXTENDED"
        reasons.append(plain)
    elif close >= pivot:
        plain = (
            f"Buy zone — price has cleared the pivot ₹{pivot:.2f}. "
            f"If wrong, risk is down to about ₹{stop:.2f}."
        )
        status = "BUY"
        reasons.append(plain)
    else:
        plain = (
            f"Wait — base is tight, but price is still under the pivot ₹{pivot:.2f}. "
            "No buy until it clears that level."
        )
        status = "WAIT"
        reasons.append(plain)

    return VcpResult(
        status=status,
        pivot=pivot,
        stop=stop,
        contractions=len(best),
        contraction_pcts=depths,
        volume_dry_up=volume_dry_up,
        pct_past_pivot=pct_past,
        plain=plain,
        reasons=reasons[:4],
    )
