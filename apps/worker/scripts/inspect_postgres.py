"""Print SaaS + market-data row counts from local PostgreSQL."""

from __future__ import annotations

import sys
from pathlib import Path

import psycopg2

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

URL = "postgresql://leadcap:leadcap_local_change_me@localhost:5432/leadcap"

SAAS = [
    '"User"',
    '"Subscription"',
    '"Payment"',
    '"LoginAttempt"',
    '"PaperTrade"',
    '"WatchlistItem"',
]
MARKET = [
    "stocks",
    "price_bars",
    "index_bars",
    "market_health_snapshots",
    "screener_results",
    "signal_logs",
    "app_settings",
]


def main() -> None:
    conn = psycopg2.connect(URL)
    cur = conn.cursor()
    print("=== Users ===")
    cur.execute(
        'SELECT id, email, username, role, "isActive" FROM "User" ORDER BY "createdAt"'
    )
    rows = cur.fetchall()
    if not rows:
        print("  (none — run npm run db:seed -w @sepa/web)")
    for row in rows:
        print(" ", row)
    print("=== Subscriptions ===")
    cur.execute(
        'SELECT "userId", status, "planCode", "currentPeriodEnd" FROM "Subscription"'
    )
    for row in cur.fetchall():
        print(" ", row)
    print("=== Row counts ===")
    for table in SAAS + MARKET:
        try:
            cur.execute(f"SELECT COUNT(*) FROM {table}")
            print(f"  {table}: {cur.fetchone()[0]}")
        except Exception as exc:
            conn.rollback()
            print(f"  {table}: missing ({exc})")
    conn.close()


if __name__ == "__main__":
    main()
