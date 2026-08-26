"""Sync stock universe + F&O lots + Mid/Smallcap segments from live NSE sources."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.nse_live import (
    fetch_cap_segment_maps,
    fetch_fno_equity_symbols,
    fetch_fno_lot_sizes,
    fetch_nifty_constituents,
    normalize_yahoo_symbol,
)
from app.models import Stock

logger = logging.getLogger(__name__)


def _upsert_constituents(
    db: Session,
    rows: list[dict[str, str]],
    *,
    existing: dict[str, Stock],
    default_cap: str | None = None,
) -> tuple[int, int, set[str]]:
    added = 0
    updated = 0
    seen: set[str] = set()
    for row in rows:
        symbol = row["symbol"]
        seen.add(symbol)
        if symbol in existing:
            stock = existing[symbol]
            stock.name = row["name"]
            if row.get("industry"):
                stock.sector = row["industry"]
            stock.universe = row["universe"]
            stock.yfinance_ticker = normalize_yahoo_symbol(symbol)
            stock.is_active = True
            if default_cap:
                stock.cap_segment = default_cap
            updated += 1
        else:
            db.add(
                Stock(
                    symbol=symbol,
                    name=row["name"],
                    sector=row.get("industry"),
                    universe=row["universe"],
                    cap_segment=default_cap or "UNKNOWN",
                    yfinance_ticker=normalize_yahoo_symbol(symbol),
                    is_active=True,
                    is_fno=False,
                )
            )
            added += 1
    return added, updated, seen


def sync_nifty_universe(db: Session, index: str = "NIFTY500") -> dict[str, int]:
    rows = fetch_nifty_constituents(index)
    existing = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    added, updated, seen = _upsert_constituents(db, rows, existing=existing)
    db.commit()
    return {"added": added, "updated": updated, "total": len(seen)}


def sync_cap_segments(db: Session) -> dict[str, int]:
    """
    Tag every stock LARGE / MID / SMALL from live NSE lists.
    Also upserts Midcap 150 + Smallcap 250 so SEPA focus names stay active.
    """
    maps = fetch_cap_segment_maps()
    mid_rows = fetch_nifty_constituents("NIFTYMIDCAP150")
    small_rows = fetch_nifty_constituents("NIFTYSMALLCAP250")

    existing = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    a1, u1, mid_seen = _upsert_constituents(
        db, mid_rows, existing=existing, default_cap="MID"
    )
    db.flush()
    existing = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    a2, u2, small_seen = _upsert_constituents(
        db, small_rows, existing=existing, default_cap="SMALL"
    )
    db.flush()

    existing = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    tagged = {"LARGE": 0, "MID": 0, "SMALL": 0, "UNKNOWN": 0}

    for symbol, stock in existing.items():
        if symbol in maps["MID"]:
            stock.cap_segment = "MID"
            stock.is_active = True
        elif symbol in maps["SMALL"]:
            stock.cap_segment = "SMALL"
            stock.is_active = True
        elif symbol in maps["LARGE"]:
            stock.cap_segment = "LARGE"
        elif stock.universe in {"NIFTY50", "NIFTY500"} and (
            not stock.cap_segment or stock.cap_segment == "UNKNOWN"
        ):
            stock.cap_segment = "LARGE"
        tagged[stock.cap_segment if stock.cap_segment in tagged else "UNKNOWN"] += 1

    # Keep Mid + Small + Nifty500 + F&O active; deactivate orphan seed names
    keep = maps["MID"] | maps["SMALL"] | maps["LARGE"] | mid_seen | small_seen
    nifty500 = {r["symbol"] for r in fetch_nifty_constituents("NIFTY500")}
    keep |= nifty500
    deactivated = 0
    for symbol, stock in existing.items():
        if symbol in keep or stock.is_fno:
            continue
        if stock.universe.startswith("NIFTY") or stock.universe in {
            "NIFTYMIDCAP150",
            "NIFTYSMALLCAP250",
        }:
            stock.is_active = False
            deactivated += 1

    db.commit()
    return {
        "midAdded": a1,
        "midUpdated": u1,
        "smallAdded": a2,
        "smallUpdated": u2,
        "deactivated": deactivated,
        **{f"tagged{k.title()}": v for k, v in tagged.items()},
    }


def sync_fno_lots(db: Session) -> dict[str, int]:
    lots = fetch_fno_lot_sizes()
    fno_symbols = set(fetch_fno_equity_symbols())
    existing = {s.symbol: s for s in db.scalars(select(Stock)).all()}
    updated = 0
    added = 0
    now = datetime.now(timezone.utc)

    for symbol, lot in lots.items():
        is_index = symbol in {"NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50"}
        if symbol in existing:
            stock = existing[symbol]
            stock.fno_lot_size = lot
            stock.is_fno = True
            stock.lot_updated_at = now
            updated += 1
        elif symbol in fno_symbols and not is_index:
            db.add(
                Stock(
                    symbol=symbol,
                    name=symbol,
                    sector=None,
                    universe="FNO",
                    cap_segment="UNKNOWN",
                    yfinance_ticker=normalize_yahoo_symbol(symbol),
                    is_active=True,
                    is_fno=True,
                    fno_lot_size=lot,
                    lot_updated_at=now,
                )
            )
            added += 1

    cleared = 0
    for symbol, stock in existing.items():
        if stock.is_fno and symbol not in lots:
            stock.is_fno = False
            stock.fno_lot_size = None
            cleared += 1

    db.commit()
    return {
        "lotsLoaded": len(lots),
        "stocksUpdated": updated,
        "stocksAdded": added,
        "fnoCleared": cleared,
    }


def sync_all_nse_meta(db: Session) -> dict[str, object]:
    uni = sync_nifty_universe(db, "NIFTY500")
    caps = sync_cap_segments(db)
    lots = sync_fno_lots(db)
    return {
        "universe": uni,
        "capSegments": caps,
        "fnoLots": lots,
        "syncedAt": datetime.now(timezone.utc).isoformat(),
    }
