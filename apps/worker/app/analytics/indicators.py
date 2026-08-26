from __future__ import annotations

import numpy as np
import pandas as pd


def sma(series: pd.Series, window: int) -> pd.Series:
    return series.rolling(window=window, min_periods=window).mean()


def slope_up(series: pd.Series, lookback: int) -> bool:
    """True if series is higher now than `lookback` bars ago (and finite)."""
    if len(series) < lookback + 1:
        return False
    a = series.iloc[-1]
    b = series.iloc[-1 - lookback]
    if pd.isna(a) or pd.isna(b):
        return False
    return float(a) > float(b)


def days_sma_rising(sma_series: pd.Series, max_look: int = 120) -> int:
    """Count consecutive sessions where SMA is >= prior session value, capped."""
    s = sma_series.dropna()
    if len(s) < 2:
        return 0
    rising = 0
    for i in range(len(s) - 1, 0, -1):
        if s.iloc[i] >= s.iloc[i - 1]:
            rising += 1
            if rising >= max_look:
                break
        else:
            break
    return rising


def higher_highs_higher_lows(close: pd.Series, lookback: int = 60) -> bool:
    if len(close) < lookback:
        return False
    window = close.iloc[-lookback:]
    mid = lookback // 2
    first, second = window.iloc[:mid], window.iloc[mid:]
    return float(second.max()) > float(first.max()) and float(second.min()) > float(first.min())


def lower_highs_lower_lows(close: pd.Series, lookback: int = 60) -> bool:
    if len(close) < lookback:
        return False
    window = close.iloc[-lookback:]
    mid = lookback // 2
    first, second = window.iloc[:mid], window.iloc[mid:]
    return float(second.max()) < float(first.max()) and float(second.min()) < float(first.min())


def enrich_ohlcv(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["sma50"] = sma(out["close"], 50)
    out["sma150"] = sma(out["close"], 150)
    out["sma200"] = sma(out["close"], 200)
    out["vol_sma50"] = sma(out["volume"], 50)
    out["high_52w"] = out["high"].rolling(252, min_periods=100).max()
    out["low_52w"] = out["low"].rolling(252, min_periods=100).min()
    return out


def performance_return(close: pd.Series, days: int) -> float:
    if len(close) <= days:
        return np.nan
    now = float(close.iloc[-1])
    then = float(close.iloc[-1 - days])
    if then == 0 or np.isnan(then) or np.isnan(now):
        return np.nan
    return (now / then) - 1.0


def weighted_rs_score(close: pd.Series) -> float:
    """IBD-style weighted trailing performance proxy (not official IBD RS)."""
    # ~63, 126, 189, 252 trading days ≈ Q1..Q4
    weights = [(63, 0.40), (126, 0.20), (189, 0.20), (252, 0.20)]
    score = 0.0
    wsum = 0.0
    for days, w in weights:
        r = performance_return(close, days)
        if np.isnan(r):
            continue
        score += w * r
        wsum += w
    if wsum == 0:
        return np.nan
    return score / wsum
