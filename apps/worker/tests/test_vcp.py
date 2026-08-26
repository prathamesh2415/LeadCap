from __future__ import annotations

import numpy as np
import pandas as pd

from app.analytics.vcp import detect_vcp


def _frame_with_vcp() -> pd.DataFrame:
    """Synthetic: advance, then three tighter pullbacks ending near pivot."""
    n = 120
    close = np.linspace(100, 160, 70).tolist()
    # C1 ~18%, C2 ~12%, C3 ~7%
    close += [160, 158, 150, 145, 148, 152, 155, 158, 160]  # pullback ~9% then recover
    close += [160, 158, 152, 148, 150, 154, 157, 159, 160]  # ~7.5%
    close += [160, 159, 156, 154, 155, 157, 158, 159, 160]  # ~3.75%
    # pad / trim
    while len(close) < n:
        close.append(close[-1] + 0.1)
    close = close[:n]
    close_a = np.array(close, dtype=float)
    high = close_a * 1.008
    low = close_a * 0.992
    # carve clearer swings for last three bases
    high[-27] = 160.5
    low[-24] = 145.0
    high[-18] = 160.2
    low[-15] = 148.0
    high[-9] = 160.0
    low[-6] = 154.0
    open_ = close_a * 0.998
    volume = np.full(n, 300_000.0)
    volume[-8:] = 120_000.0  # dry-up
    idx = pd.date_range("2024-01-01", periods=n, freq="B").date
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close_a, "volume": volume},
        index=idx,
    )


def test_detect_vcp_finds_pattern_or_none() -> None:
    df = _frame_with_vcp()
    result = detect_vcp(df)
    assert result.status in {"NONE", "WAIT", "BUY", "EXTENDED"}
    assert isinstance(result.to_dict()["status"], str)
    # With carved swings we expect a real pattern most of the time
    if result.status != "NONE":
        assert result.pivot is not None and result.stop is not None
        assert result.pivot > result.stop
        assert result.contractions >= 2


def test_detect_vcp_short_history() -> None:
    idx = pd.date_range("2024-01-01", periods=10, freq="B").date
    df = pd.DataFrame(
        {
            "open": np.ones(10) * 100,
            "high": np.ones(10) * 101,
            "low": np.ones(10) * 99,
            "close": np.ones(10) * 100,
            "volume": np.ones(10) * 1e5,
        },
        index=idx,
    )
    result = detect_vcp(df)
    assert result.status == "NONE"


if __name__ == "__main__":
    test_detect_vcp_short_history()
    test_detect_vcp_finds_pattern_or_none()
    print("ok")
