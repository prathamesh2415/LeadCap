"""Starter NSE universe — Nifty 50 core + liquid Nifty 500 names for Phase 1.

Expand via scripts/seed_universe.py or a full Nifty 500 CSV later.
yfinance tickers use .NS suffix.
"""

from __future__ import annotations

# (symbol, name, sector, universe)
SEED_STOCKS: list[tuple[str, str, str, str]] = [
    ("RELIANCE", "Reliance Industries", "Energy", "NIFTY50"),
    ("TCS", "Tata Consultancy Services", "IT", "NIFTY50"),
    ("HDFCBANK", "HDFC Bank", "Financials", "NIFTY50"),
    ("ICICIBANK", "ICICI Bank", "Financials", "NIFTY50"),
    ("INFY", "Infosys", "IT", "NIFTY50"),
    ("ITC", "ITC", "FMCG", "NIFTY50"),
    ("SBIN", "State Bank of India", "Financials", "NIFTY50"),
    ("BHARTIARTL", "Bharti Airtel", "Telecom", "NIFTY50"),
    ("KOTAKBANK", "Kotak Mahindra Bank", "Financials", "NIFTY50"),
    ("LT", "Larsen & Toubro", "Industrials", "NIFTY50"),
    ("AXISBANK", "Axis Bank", "Financials", "NIFTY50"),
    ("BAJFINANCE", "Bajaj Finance", "Financials", "NIFTY50"),
    ("ASIANPAINT", "Asian Paints", "Consumer", "NIFTY50"),
    ("MARUTI", "Maruti Suzuki", "Auto", "NIFTY50"),
    ("SUNPHARMA", "Sun Pharma", "Pharma", "NIFTY50"),
    ("TITAN", "Titan Company", "Consumer", "NIFTY50"),
    ("WIPRO", "Wipro", "IT", "NIFTY50"),
    ("HCLTECH", "HCL Technologies", "IT", "NIFTY50"),
    ("ULTRACEMCO", "UltraTech Cement", "Materials", "NIFTY50"),
    ("NESTLEIND", "Nestle India", "FMCG", "NIFTY50"),
    ("POWERGRID", "Power Grid", "Utilities", "NIFTY50"),
    ("NTPC", "NTPC", "Utilities", "NIFTY50"),
    ("TMPV", "Tata Motors (Passenger)", "Auto", "NIFTY50"),
    ("TATASTEEL", "Tata Steel", "Materials", "NIFTY50"),
    ("ADANIENT", "Adani Enterprises", "Conglomerate", "NIFTY50"),
    ("ADANIPORTS", "Adani Ports", "Industrials", "NIFTY50"),
    ("TECHM", "Tech Mahindra", "IT", "NIFTY50"),
    ("ONGC", "ONGC", "Energy", "NIFTY50"),
    ("COALINDIA", "Coal India", "Energy", "NIFTY50"),
    ("BAJAJFINSV", "Bajaj Finserv", "Financials", "NIFTY50"),
    ("JSWSTEEL", "JSW Steel", "Materials", "NIFTY50"),
    ("HINDALCO", "Hindalco", "Materials", "NIFTY50"),
    ("GRASIM", "Grasim Industries", "Materials", "NIFTY50"),
    ("CIPLA", "Cipla", "Pharma", "NIFTY50"),
    ("DRREDDY", "Dr Reddy's Labs", "Pharma", "NIFTY50"),
    ("APOLLOHOSP", "Apollo Hospitals", "Healthcare", "NIFTY50"),
    ("EICHERMOT", "Eicher Motors", "Auto", "NIFTY50"),
    ("HEROMOTOCO", "Hero MotoCorp", "Auto", "NIFTY50"),
    ("BPCL", "BPCL", "Energy", "NIFTY50"),
    ("INDUSINDBK", "IndusInd Bank", "Financials", "NIFTY50"),
    ("DIVISLAB", "Divi's Laboratories", "Pharma", "NIFTY50"),
    ("BRITANNIA", "Britannia", "FMCG", "NIFTY50"),
    ("TATACONSUM", "Tata Consumer", "FMCG", "NIFTY50"),
    ("HINDUNILVR", "Hindustan Unilever", "FMCG", "NIFTY50"),
    ("M&M", "Mahindra & Mahindra", "Auto", "NIFTY50"),
    ("SBILIFE", "SBI Life", "Financials", "NIFTY50"),
    ("HDFCLIFE", "HDFC Life", "Financials", "NIFTY50"),
    ("BAJAJ-AUTO", "Bajaj Auto", "Auto", "NIFTY50"),
    ("LTIM", "LTIMindtree", "IT", "NIFTY50"),  # Yahoo sometimes 404s; ingest tries .BO fallback
    ("BEL", "Bharat Electronics", "Industrials", "NIFTY50"),
    # Extra liquid mid/large for broader Phase-1 screening
    ("DIXON", "Dixon Technologies", "Consumer", "NIFTY500"),
    ("POLYCAB", "Polycab India", "Industrials", "NIFTY500"),
    ("PERSISTENT", "Persistent Systems", "IT", "NIFTY500"),
    ("COFORGE", "Coforge", "IT", "NIFTY500"),
    ("KPITTECH", "KPIT Technologies", "IT", "NIFTY500"),
    ("HAL", "Hindustan Aeronautics", "Industrials", "NIFTY500"),
    ("SOLARINDS", "Solar Industries", "Materials", "NIFTY500"),
    ("CGPOWER", "CG Power", "Industrials", "NIFTY500"),
    ("MAXHEALTH", "Max Healthcare", "Healthcare", "NIFTY500"),
    ("ETERNAL", "Eternal (Zomato)", "Consumer", "NIFTY500"),
    ("NYKAA", "FSN E-Commerce (Nykaa)", "Consumer", "NIFTY500"),
    ("POLICYBZR", "Policybazaar", "Financials", "NIFTY500"),
    ("IRFC", "IRFC", "Financials", "NIFTY500"),
    ("RECLTD", "REC", "Financials", "NIFTY500"),
    ("PFC", "Power Finance Corp", "Financials", "NIFTY500"),
    ("LODHA", "Macrotech Developers", "Realty", "NIFTY500"),
    ("GODREJPROP", "Godrej Properties", "Realty", "NIFTY500"),
    ("DALBHARAT", "Dalmia Bharat", "Materials", "NIFTY500"),
    ("PIIND", "PI Industries", "Materials", "NIFTY500"),
    ("ASTRAL", "Astral", "Materials", "NIFTY500"),
    ("SUPREMEIND", "Supreme Industries", "Materials", "NIFTY500"),
    ("CUMMINSIND", "Cummins India", "Industrials", "NIFTY500"),
    ("ABB", "ABB India", "Industrials", "NIFTY500"),
    ("SIEMENS", "Siemens", "Industrials", "NIFTY500"),
    ("HAVELLS", "Havells India", "Consumer", "NIFTY500"),
    ("VOLTAS", "Voltas", "Consumer", "NIFTY500"),
    ("TRENT", "Trent", "Consumer", "NIFTY500"),
    ("PAGEIND", "Page Industries", "Consumer", "NIFTY500"),
    ("INDIGO", "InterGlobe Aviation", "Industrials", "NIFTY500"),
]


# Yahoo / NSE ticker aliases (corporate actions, rebrands)
YF_TICKER_OVERRIDES: dict[str, str] = {
    "TMPV": "TMPV.NS",
    "ETERNAL": "ETERNAL.NS",
    "POLICYBZR": "POLICYBZR.NS",
}

YF_TICKER_FALLBACKS: dict[str, list[str]] = {
    "LTIM": ["LTIM.NS", "LTIM.BO"],
    "TMPV": ["TMPV.NS", "TATAMOTORS.NS", "TMPV.BO"],
    "ETERNAL": ["ETERNAL.NS", "ZOMATO.NS", "ETERNAL.BO"],
}


def to_yfinance(symbol: str) -> str:
    return YF_TICKER_OVERRIDES.get(symbol, f"{symbol}.NS")


def ticker_candidates(symbol: str, primary: str) -> list[str]:
    extras = YF_TICKER_FALLBACKS.get(symbol, [])
    ordered = [primary, *extras]
    seen: set[str] = set()
    out: list[str] = []
    for t in ordered:
        if t not in seen:
            seen.add(t)
            out.append(t)
    return out
