from __future__ import annotations

import numpy as np
import pandas as pd

from app.analytics.trend_template import evaluate_trend_template, rank_rs_ratings


def _synthetic_uptrend(n: int = 300) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    close = 100 + np.cumsum(rng.normal(0.35, 1.0, n))
    close = np.maximum(close, 20)
    high = close * 1.01
    low = close * 0.99
    open_ = close * 0.995
    volume = rng.integers(100_000, 500_000, n).astype(float)
    idx = pd.date_range("2023-01-01", periods=n, freq="B").date
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=idx,
    )


def test_rank_rs_and_template_runs() -> None:
    df = _synthetic_uptrend()
    ranks = rank_rs_ratings({"AAA": 0.5, "BBB": 0.1, "CCC": -0.2})
    assert ranks["AAA"] > ranks["BBB"] > ranks["CCC"]
    result = evaluate_trend_template("AAA", df, rs_rating=85.0, name="Test", sector="IT")
    assert result is not None
    assert 0 <= result.trend_score <= 8
    assert len(result.rules) == 8


if __name__ == "__main__":
    test_rank_rs_and_template_runs()
    print("ok")
