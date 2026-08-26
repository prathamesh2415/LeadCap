"""Live NSE reference data — Nifty constituents + F&O market lots (not hardcoded)."""

from __future__ import annotations

import csv
import io
import logging
from datetime import datetime, timezone
from typing import Any

import httpx

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    ),
    "Accept": "*/*",
}

NIFTY500_CSV = "https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv"
NIFTY50_CSV = "https://nsearchives.nseindia.com/content/indices/ind_nifty50list.csv"
NIFTY_MIDCAP150_CSV = (
    "https://nsearchives.nseindia.com/content/indices/ind_niftymidcap150list.csv"
)
NIFTY_SMALLCAP250_CSV = (
    "https://nsearchives.nseindia.com/content/indices/ind_niftysmallcap250list.csv"
)
FO_LOTS_CSV = "https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv"

INDEX_CSV: dict[str, tuple[str, str]] = {
    "NIFTY50": (NIFTY50_CSV, "NIFTY50"),
    "NIFTY500": (NIFTY500_CSV, "NIFTY500"),
    "NIFTYMIDCAP150": (NIFTY_MIDCAP150_CSV, "NIFTYMIDCAP150"),
    "NIFTYSMALLCAP250": (NIFTY_SMALLCAP250_CSV, "NIFTYSMALLCAP250"),
}


def _get_text(url: str, timeout: float = 45.0) -> str:
    with httpx.Client(headers=HEADERS, timeout=timeout, follow_redirects=True) as client:
        res = client.get(url)
        res.raise_for_status()
        return res.text


def fetch_nifty_constituents(index: str = "NIFTY500") -> list[dict[str, str]]:
    """Return [{symbol, name, industry, universe}] from official NSE index CSV."""
    key = index.upper().replace(" ", "")
    if key not in INDEX_CSV:
        # Legacy aliases
        if "50" in key and "500" not in key and "MID" not in key and "SMALL" not in key:
            key = "NIFTY50"
        else:
            key = "NIFTY500"
    url, universe = INDEX_CSV[key]
    text = _get_text(url)
    reader = csv.DictReader(io.StringIO(text))
    out: list[dict[str, str]] = []
    for row in reader:
        symbol = (row.get("Symbol") or row.get("symbol") or "").strip()
        if not symbol:
            continue
        industry = (row.get("Industry") or row.get("industry") or "").strip() or None
        out.append(
            {
                "symbol": symbol.upper(),
                "name": (row.get("Company Name") or row.get("Company") or symbol).strip(),
                "industry": industry,
                "universe": universe,
            }
        )
    if not out:
        raise RuntimeError(f"No constituents parsed from {url}")
    logger.info("Fetched %s constituents for %s", len(out), universe)
    return out


def fetch_cap_segment_maps() -> dict[str, set[str]]:
    """
    Live Midcap 150 / Smallcap 250 membership for SEPA focus segments.
    Returns {"MID": {...}, "SMALL": {...}, "LARGE": {...}} where LARGE = Nifty 50.
    """
    mid = {r["symbol"] for r in fetch_nifty_constituents("NIFTYMIDCAP150")}
    small = {r["symbol"] for r in fetch_nifty_constituents("NIFTYSMALLCAP250")}
    large = {r["symbol"] for r in fetch_nifty_constituents("NIFTY50")}
    # Prefer mid/small over large if a name somehow overlaps
    large -= mid | small
    small -= mid  # Midcap list wins on rare overlap
    return {"LARGE": large, "MID": mid, "SMALL": small}


def fetch_fno_lot_sizes() -> dict[str, int]:
    """
    Parse NSE fo_mktlots.csv → {SYMBOL: lot_size}.
    Uses the nearest non-empty monthly lot column per symbol.
    """
    text = _get_text(FO_LOTS_CSV)
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        raise RuntimeError("Empty fo_mktlots.csv")

    # Header may have padded spaces
    header = [h.strip() for h in lines[0].split(",")]
    lots: dict[str, int] = {}
    for line in lines[1:]:
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 3:
            continue
        # columns: UNDERLYING, SYMBOL, month lots...
        symbol = parts[1].strip().upper()
        if not symbol or symbol == "SYMBOL":
            continue
        lot_val: int | None = None
        for cell in parts[2:]:
            cell = cell.strip()
            if not cell:
                continue
            try:
                lot_val = int(float(cell))
                break
            except ValueError:
                continue
        if lot_val and lot_val > 0:
            lots[symbol] = lot_val

    if not lots:
        raise RuntimeError("No lot sizes parsed from fo_mktlots.csv")
    logger.info("Fetched %s F&O lot sizes from NSE", len(lots))
    return lots


def fetch_fno_equity_symbols() -> list[str]:
    """F&O equity underlyings via nselib (live NSE)."""
    try:
        from nselib import capital_market

        df = capital_market.fno_equity_list()
        symbols = [str(s).strip().upper() for s in df["symbol"].tolist() if str(s).strip()]
        logger.info("Fetched %s F&O equity symbols via nselib", len(symbols))
        return symbols
    except Exception:
        logger.exception("nselib fno_equity_list failed — falling back to lot-file symbols")
        return list(fetch_fno_lot_sizes().keys())


def fetch_option_atm_premium(symbol: str, spot: float) -> dict[str, Any] | None:
    """
    Best-effort ATM CE/PE LTP from NSE live option chain.
    Returns None if NSE blocks or payload is empty (UI must not invent premiums).
    """
    try:
        from nselib import derivatives

        df = derivatives.nse_live_option_chain(symbol)
        if df is None or getattr(df, "empty", True):
            return None
        # nselib column names vary; be defensive
        cols = {c.lower(): c for c in df.columns}
        strike_col = cols.get("strike_price") or cols.get("strike") or cols.get("strike price")
        ce_col = cols.get("ce ltp") or cols.get("call_ltp") or cols.get("ce_ltp")
        pe_col = cols.get("pe ltp") or cols.get("put_ltp") or cols.get("pe_ltp")
        if not strike_col:
            return None
        strikes = df[strike_col].astype(float)
        atm_idx = (strikes - spot).abs().idxmin()
        row = df.loc[atm_idx]
        ce = float(row[ce_col]) if ce_col and row.get(ce_col) == row.get(ce_col) else None
        pe = float(row[pe_col]) if pe_col and row.get(pe_col) == row.get(pe_col) else None
        return {
            "symbol": symbol.upper(),
            "spot": spot,
            "atmStrike": float(row[strike_col]),
            "callLtp": ce,
            "putLtp": pe,
            "asOf": datetime.now(timezone.utc).isoformat(),
            "source": "nse_live_option_chain",
        }
    except Exception:
        logger.exception("Option chain unavailable for %s", symbol)
        return None


def normalize_yahoo_symbol(symbol: str) -> str:
    """NSE cash symbol → Yahoo Finance ticker."""
    return f"{symbol.upper()}.NS"
