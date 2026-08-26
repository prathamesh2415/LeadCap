"""India-market calendar helpers — always anchor to Asia/Kolkata, not server UTC."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")


def now_ist() -> datetime:
    return datetime.now(IST)


def today_ist() -> date:
    return now_ist().date()


def is_stale(as_of: date | None, *, max_age_days: int = 3) -> bool:
    """True if as_of is missing or older than max_age calendar days (weekends/holidays)."""
    if as_of is None:
        return True
    return (today_ist() - as_of).days > max_age_days


def lookback_start(days: int) -> date:
    """Calendar lookback start from today IST (pads for weekends)."""
    return today_ist() - timedelta(days=int(days * 1.6))
