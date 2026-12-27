"""Strategy Comparison Arena: tests 4 single-indicator strategies vs Combined Multi-Strategy Confluence side-by-side."""

from __future__ import annotations
import json
import sys
from typing import Any, Dict, List

from backtest_engine import run_backtest


def main() -> None:
    payload = json.load(sys.stdin)
    symbol = str(payload.get("symbol", "RELIANCE"))
    candles = payload.get("candles") or []
    capital = float(payload.get("capital", 10000.0))
    leverage = float(payload.get("leverage", 5.0))
    slippage_bps = float(payload.get("slippage_bps", 5.0))

    configs = [
        {
            "id": "vwap_only",
            "name": "VWAP Breakout Only",
            "description": "Trades price breaks above or below session VWAP with trailing stop.",
            "params": {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps, "use_vwap": True, "use_orb": False, "use_ema": False, "use_rsi": False, "min_agree": 1, "trailing_enabled": True},
        },
        {
            "id": "orb_only",
            "name": "ORB 15m Only",
            "description": "Buys above or shorts below the first 15-minute opening range.",
            "params": {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps, "use_vwap": False, "use_orb": True, "use_ema": False, "use_rsi": False, "min_agree": 1, "trailing_enabled": True},
        },
        {
            "id": "ema_only",
            "name": "EMA 9/21 Cross Only",
            "description": "Trend-following crossovers between fast EMA(9) and slow EMA(21).",
            "params": {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps, "use_vwap": False, "use_orb": False, "use_ema": True, "use_rsi": False, "min_agree": 1, "trailing_enabled": True},
        },
        {
            "id": "rsi_only",
            "name": "RSI Momentum Only",
            "description": "Enters only when RSI sits in balanced momentum continuation zones.",
            "params": {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps, "use_vwap": False, "use_orb": False, "use_ema": False, "use_rsi": True, "min_agree": 1, "trailing_enabled": True},
        },
        {
            "id": "confluence_combo",
            "name": "Combined Confluence (ArthaPaper)",
            "description": "Requires at least 3 of 4 independent strategies to align before entering.",
            "params": {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps, "use_vwap": True, "use_orb": True, "use_ema": True, "use_rsi": True, "min_agree": 3, "trailing_enabled": True},
        },
    ]

    results: List[Dict[str, Any]] = []
    for cfg in configs:
        bt = run_backtest(candles, symbol, cfg["params"])
        m = bt.get("metrics") or {}
        gross = float(m.get("gross_pnl", 0.0))
        charges = float(m.get("total_charges", 0.0))
        charge_drag_pct = round((charges / max(abs(gross), 1.0)) * 100.0, 1) if gross != 0 else 0.0
        results.append(
            {
                "id": cfg["id"],
                "name": cfg["name"],
                "description": cfg["description"],
                "metrics": m,
                "charge_drag_pct": charge_drag_pct,
                "equity_curve": bt.get("equity_curve") or [],
            }
        )

    results.sort(key=lambda r: float(r["metrics"].get("net_pnl", 0.0)), reverse=True)
    winner = results[0] if results else None
    combo = next((r for r in results if r["id"] == "confluence_combo"), None)
    lessons: List[str] = []
    if winner:
        wm = winner["metrics"]
        lessons.append(
            f"{winner['name']} led this session with ₹{wm.get('net_pnl', 0):.2f} net ({wm.get('win_rate', 0)}% win rate, {wm.get('total_trades', 0)} trades)."
        )
    if combo:
        single_avg_trades = sum(r["metrics"].get("total_trades", 0) for r in results if r["id"] != "confluence_combo") / max(1, len(results) - 1)
        combo_trades = combo["metrics"].get("total_trades", 0)
        if combo_trades < single_avg_trades:
            lessons.append(
                f"Combining 3+ confirming signals cut trade count from ~{single_avg_trades:.1f} to {combo_trades}, reducing brokerage, STT, and slippage drag."
            )
    high_fee = max(results, key=lambda r: float(r["metrics"].get("total_charges", 0.0))) if results else None
    if high_fee and high_fee["metrics"].get("total_charges", 0) > 0:
        lessons.append(
            f"{high_fee['name']} paid the highest friction (₹{high_fee['metrics'].get('total_charges', 0):.2f} in NSE charges + slippage) due to turnover."
        )

    print(
        json.dumps(
            {
                "symbol": symbol,
                "capital": capital,
                "leverage": leverage,
                "results": results,
                "winner_id": winner["id"] if winner else "",
                "lessons": lessons,
            }
        )
    )


if __name__ == "__main__":
    main()
