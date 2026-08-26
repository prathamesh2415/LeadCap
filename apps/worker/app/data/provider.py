from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import date, timedelta

import pandas as pd
import yfinance as yf

from app.timeutil import today_ist


class DataProvider(ABC):
    """Abstract market data access — swap yfinance for broker API later."""

    @abstractmethod
    def fetch_ohlcv(self, ticker: str, start: date, end: date) -> pd.DataFrame:
        """Return DataFrame indexed by date with columns: open, high, low, close, volume, adj_close."""

    @abstractmethod
    def fetch_many(self, tickers: list[str], start: date, end: date) -> dict[str, pd.DataFrame]:
        ...


class YFinanceProvider(DataProvider):
    def fetch_ohlcv(self, ticker: str, start: date, end: date) -> pd.DataFrame:
        end = max(end, today_ist())
        # yfinance `end` is exclusive and timezone-sensitive — pad so today's IST bar is included
        end_pad = end + timedelta(days=3)
        raw = yf.download(
            ticker,
            start=start.isoformat(),
            end=end_pad.isoformat(),
            auto_adjust=False,
            progress=False,
            threads=False,
        )
        df = self._normalize(raw)
        if df.empty:
            # Fallback: period fetch often returns the freshest available session
            hist = yf.Ticker(ticker).history(period="2y", auto_adjust=False)
            df = self._normalize(hist)
        return self._clip(df, start, end)

    def fetch_many(self, tickers: list[str], start: date, end: date) -> dict[str, pd.DataFrame]:
        if not tickers:
            return {}
        end = max(end, today_ist())
        end_pad = end + timedelta(days=3)
        raw = yf.download(
            tickers,
            start=start.isoformat(),
            end=end_pad.isoformat(),
            auto_adjust=False,
            progress=False,
            group_by="ticker",
            threads=True,
        )
        out: dict[str, pd.DataFrame] = {}
        if len(tickers) == 1:
            out[tickers[0]] = self._clip(self._normalize(raw), start, end)
            return out
        for t in tickers:
            try:
                frame = raw[t] if t in raw.columns.get_level_values(0) else pd.DataFrame()
            except Exception:
                frame = pd.DataFrame()
            df = self._normalize(frame)
            if df.empty:
                try:
                    hist = yf.Ticker(t).history(period="2y", auto_adjust=False)
                    df = self._normalize(hist)
                except Exception:
                    df = pd.DataFrame()
            out[t] = self._clip(df, start, end)
        return out

    @staticmethod
    def _clip(df: pd.DataFrame, start: date, end: date) -> pd.DataFrame:
        if df is None or df.empty:
            return pd.DataFrame(columns=["open", "high", "low", "close", "volume", "adj_close"])
        # Keep through latest available session up to end (today IST)
        mask = (df.index >= start) & (df.index <= end)
        return df.loc[mask].copy()

    @staticmethod
    def _normalize(raw: pd.DataFrame) -> pd.DataFrame:
        if raw is None or raw.empty:
            return pd.DataFrame(columns=["open", "high", "low", "close", "volume", "adj_close"])
        df = raw.copy()
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = [c[0] if isinstance(c, tuple) else c for c in df.columns]
        rename = {
            "Open": "open",
            "High": "high",
            "Low": "low",
            "Close": "close",
            "Volume": "volume",
            "Adj Close": "adj_close",
        }
        df = df.rename(columns=rename)
        keep = [c for c in ["open", "high", "low", "close", "volume", "adj_close"] if c in df.columns]
        df = df[keep].dropna(subset=["close"])
        # Normalize to calendar dates in India-friendly naive dates
        idx = pd.to_datetime(df.index)
        if getattr(idx, "tz", None) is not None:
            idx = idx.tz_convert("Asia/Kolkata")
        df.index = idx.date
        df.index.name = "trade_date"
        return df


def get_provider(name: str | None = None) -> DataProvider:
    provider = (name or "yfinance").lower()
    if provider == "yfinance":
        return YFinanceProvider()
    raise ValueError(f"Unknown data provider: {provider}")


# Yahoo Finance tickers for NSE indices
INDEX_TICKERS: dict[str, str] = {
    "NIFTY50": "^NSEI",
    "NIFTY500": "^CRSLDX",
    "NIFTYMIDCAP150": "^NSEMDCP50",
    "NIFTYSMALLCAP250": "NIFTYSML250.NS",
}

INDEX_FALLBACKS: dict[str, list[str]] = {
    "NIFTY500": ["^CRSLDX", "^NSEI"],
    "NIFTYMIDCAP150": ["^NSEMDCP50", "NIFTY_MIDCAP_100.NS", "^NSEI"],
    "NIFTYSMALLCAP250": ["NIFTYSML250.NS", "^CNXSC", "NIFTY_SMLCAP_100.NS", "^NSEI"],
}

# INR commodity ETF proxies (stored in index_bars like indices)
COMMODITY_TICKERS: dict[str, str] = {
    "GOLD": "GOLDBEES.NS",
    "SILVER": "SILVERBEES.NS",
}

COMMODITY_FALLBACKS: dict[str, list[str]] = {
    "GOLD": ["GOLDBEES.NS", "GC=F"],
    "SILVER": ["SILVERBEES.NS", "SI=F"],
}

COMMODITY_LABELS: dict[str, str] = {
    "GOLD": "Gold (GOLDBEES)",
    "SILVER": "Silver (SILVERBEES)",
}

EQUITY_INDEX_SYMBOLS: tuple[str, ...] = (
    "NIFTY50",
    "NIFTY500",
    "NIFTYMIDCAP150",
    "NIFTYSMALLCAP250",
)

COMMODITY_SYMBOLS: tuple[str, ...] = ("GOLD", "SILVER")
