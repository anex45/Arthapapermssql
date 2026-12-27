"""Standalone incremental sync exporter from local SQLite ledger to Windows SQL Server (MSSQL).

Usage (on your local Windows machine with ODBC Driver 18 for SQL Server):
  set MSSQL_CONNECTION_STRING=DRIVER={ODBC Driver 18 for SQL Server};SERVER=YOUR_HOST\\SQLEXPRESS;DATABASE=UpstoxPaperTradingDB;Trusted_Connection=yes;Encrypt=yes;TrustServerCertificate=yes
  set DB_PATH=data/trades.sqlite3
  pip install pyodbc
  python mssql_sync_exporter.py
"""

from __future__ import annotations
import os
import sqlite3
import sys


def get_env_required(name: str) -> str:
    val = os.environ.get(name, "").strip()
    if not val:
        print(f"ERROR: Environment variable {name} is required.", file=sys.stderr)
        sys.exit(1)
    return val


def main() -> None:
    try:
        import pyodbc  # type: ignore
    except ImportError:
        print("ERROR: pyodbc is not installed. Run: pip install pyodbc", file=sys.stderr)
        sys.exit(1)

    sqlite_path = os.environ.get("DB_PATH", "data/trades.sqlite3")
    mssql_conn_str = get_env_required("MSSQL_CONNECTION_STRING")

    if not os.path.exists(sqlite_path):
        print(f"ERROR: SQLite DB not found at {sqlite_path}", file=sys.stderr)
        sys.exit(1)

    sq = sqlite3.connect(sqlite_path)
    sq.row_factory = sqlite3.Row
    ms = pyodbc.connect(mssql_conn_str, autocommit=False)
    cur = ms.cursor()

    trades = sq.execute("SELECT * FROM paper_trades ORDER BY id ASC").fetchall()
    synced_trades = 0
    for t in trades:
        cur.execute(
            """
            MERGE dbo.PaperTrades AS target
            USING (SELECT ? AS SqliteId) AS src
            ON target.SqliteId = src.SqliteId
            WHEN NOT MATCHED THEN
              INSERT (
                SqliteId, Symbol, Direction, Qty, Leverage, Mode,
                EntryPrice, ExitPrice, StopLoss, TargetPrice,
                GrossPnl, TotalCharges, Brokerage, Stt, ExchangeTxn,
                Sebi, StampDuty, Gst, Slippage, NetPnl,
                Mfe, Mae, ExitReason, StrategyTag, Rationale,
                OpenedAt, ClosedAt
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            t["id"],
            t["id"], t["symbol"], t["direction"], t["qty"], t["leverage"], t["mode"],
            t["entry_price"], t["exit_price"], t["stop_loss"], t["target_price"],
            t["gross_pnl"], t["total_charges"], t["brokerage"], t["stt"], t["exchange_txn"],
            t["sebi"], t["stamp_duty"], t["gst"], t["slippage"], t["net_pnl"],
            t["mfe"], t["mae"], t["exit_reason"], t["strategy_tag"], t["rationale"],
            t["opened_at"], t["closed_at"],
        )
        synced_trades += 1

    decisions = sq.execute("SELECT * FROM decision_log ORDER BY id ASC").fetchall()
    synced_decisions = 0
    for d in decisions:
        cur.execute(
            """
            MERGE dbo.DecisionLog AS target
            USING (SELECT ? AS SqliteId) AS src
            ON target.SqliteId = src.SqliteId
            WHEN NOT MATCHED THEN
              INSERT (SqliteId, EventType, Symbol, Price, Reasoning, Mode, CreatedAt)
              VALUES (?, ?, ?, ?, ?, ?, ?);
            """,
            d["id"],
            d["id"], d["event_type"], d["symbol"], d["price"], d["reasoning"], d["mode"], d["created_at"],
        )
        synced_decisions += 1

    ms.commit()
    cur.close()
    ms.close()
    sq.close()
    print(f"Synced {synced_trades} trades and {synced_decisions} decision logs into UpstoxPaperTradingDB.")


if __name__ == "__main__":
    main()
