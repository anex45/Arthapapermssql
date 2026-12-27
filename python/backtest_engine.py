"""Bar-by-bar NSE intraday backtesting engine with exact Indian fees, trailing stops, and time-of-day heatmap."""

from __future__ import annotations
import json
import math
import sys
from typing import Any, Dict, List

from common import (
    atr,
    compute_nse_intraday_charges,
    ema,
    rsi,
    vwap,
)


def bucket_time(ts: str) -> str:
    # Expects HH:MM or ISO timestamp containing HH:MM
    hhmm = ts
    if "T" in ts:
        hhmm = ts.split("T")[1][:5]
    elif " " in ts:
        hhmm = ts.split(" ")[1][:5]
    if hhmm < "10:00":
        return "09:15–10:00"
    if hhmm < "11:00":
        return "10:00–11:00"
    if hhmm < "12:30":
        return "11:00–12:30"
    if hhmm < "14:00":
        return "12:30–14:00"
    return "14:00–15:15"


def run_backtest(
    candles: List[Dict[str, Any]],
    symbol: str,
    params: Dict[str, Any],
) -> Dict[str, Any]:
    capital = float(params.get("capital", 10000.0))
    leverage = float(params.get("leverage", 5.0))
    slippage_bps = float(params.get("slippage_bps", 5.0))
    ema_fast = int(params.get("ema_fast", 9))
    ema_slow = int(params.get("ema_slow", 21))
    rsi_min = float(params.get("rsi_min", 52.0))
    rsi_max = float(params.get("rsi_max", 74.0))
    sl_atr_mult = float(params.get("sl_atr_mult", 1.2))
    tp_atr_mult = float(params.get("tp_atr_mult", 1.9))
    trailing_enabled = bool(params.get("trailing_enabled", True))
    use_vwap = bool(params.get("use_vwap", True))
    use_orb = bool(params.get("use_orb", True))
    use_ema = bool(params.get("use_ema", True))
    use_rsi = bool(params.get("use_rsi", True))
    min_agree = int(params.get("min_agree", 2))

    if len(candles) < max(ema_slow + 4, 15):
        return {"trades": [], "equity_curve": [], "metrics": {}, "heatmap": []}

    closes = [float(c["close"]) for c in candles]
    highs = [float(c["high"]) for c in candles]
    lows = [float(c["low"]) for c in candles]
    e_fast = ema(closes, ema_fast)
    e_slow = ema(closes, ema_slow)
    vw = vwap(candles)
    r_arr = rsi(closes, 14)
    a_arr = atr(candles, 14)

    orb_bars = min(3, max(1, len(candles) // 10))
    orb_high = max(highs[:orb_bars])
    orb_low = min(lows[:orb_bars])

    trades: List[Dict[str, Any]] = []
    equity = capital
    peak = capital
    max_dd = 0.0
    equity_curve: List[Dict[str, Any]] = [{"index": 0, "time": candles[0].get("time", "09:15"), "equity": round(equity, 2)}]

    position: Dict[str, Any] | None = None
    last_exit_idx = -2

    for i in range(max(orb_bars, 5), len(candles)):
        c = candles[i]
        t_str = str(c.get("time", f"bar-{i}"))
        h = float(c["high"])
        l = float(c["low"])
        cl = float(c["close"])
        a_val = max(a_arr[i], cl * 0.0025)

        if position is not None:
            is_buy = position["direction"] == "BUY"
            # Update MFE/MAE
            fav = (h - position["entry"]) * position["qty"] if is_buy else (position["entry"] - l) * position["qty"]
            adv = (l - position["entry"]) * position["qty"] if is_buy else (position["entry"] - h) * position["qty"]
            position["mfe"] = max(position["mfe"], fav)
            position["mae"] = min(position["mae"], adv)

            # Breakeven & Trailing Stop
            if trailing_enabled:
                risk_dist = position["risk_dist"]
                if is_buy:
                    if h >= position["entry"] + risk_dist * 0.85:
                        position["sl"] = max(position["sl"], position["entry"] + position["breakeven_pts"])
                    if h >= position["entry"] + risk_dist * 1.2:
                        position["sl"] = max(position["sl"], h - a_val * 0.9)
                else:
                    if l <= position["entry"] - risk_dist * 0.85:
                        position["sl"] = min(position["sl"], position["entry"] - position["breakeven_pts"])
                    if l <= position["entry"] - risk_dist * 1.2:
                        position["sl"] = min(position["sl"], l + a_val * 0.9)

            exit_price = None
            exit_reason = ""
            if is_buy:
                if l <= position["sl"]:
                    exit_price = position["sl"]
                    exit_reason = "TRAILING_SL" if position["sl"] > position["initial_sl"] else "STOP_LOSS"
                elif h >= position["tp"]:
                    exit_price = position["tp"]
                    exit_reason = "TARGET_HIT"
            else:
                if h >= position["sl"]:
                    exit_price = position["sl"]
                    exit_reason = "TRAILING_SL" if position["sl"] < position["initial_sl"] else "STOP_LOSS"
                elif l <= position["tp"]:
                    exit_price = position["tp"]
                    exit_reason = "TARGET_HIT"

            if exit_price is None and i == len(candles) - 1:
                exit_price = cl
                exit_reason = "MIS_SQUAREOFF_1515"

            if exit_price is not None:
                ch = compute_nse_intraday_charges(position["entry"], exit_price, position["qty"], position["direction"], slippage_bps)
                equity += ch["net_pnl"]
                peak = max(peak, equity)
                dd = peak - equity
                max_dd = max(max_dd, dd)
                trades.append(
                    {
                        "symbol": symbol,
                        "direction": position["direction"],
                        "entry_time": position["entry_time"],
                        "exit_time": t_str,
                        "entry_price": round(position["entry"], 2),
                        "exit_price": round(exit_price, 2),
                        "qty": position["qty"],
                        "gross_pnl": ch["gross_pnl"],
                        "total_charges": ch["total_charges"],
                        "net_pnl": ch["net_pnl"],
                        "mfe": round(position["mfe"], 2),
                        "mae": round(position["mae"], 2),
                        "exit_reason": exit_reason,
                        "bucket": bucket_time(position["entry_time"]),
                        "reason": position["reason"],
                    }
                )
                equity_curve.append({"index": len(trades), "time": t_str, "equity": round(equity, 2)})
                position = None
                last_exit_idx = i
            continue

        # Entry checks (leave 2 bars cooldown and avoid opening in final 2 bars)
        if i - last_exit_idx < 2 or i >= len(candles) - 2:
            continue

        bull_votes = 0
        bear_votes = 0
        reasons: List[str] = []

        if use_vwap:
            if cl > vw[i]:
                bull_votes += 1
                reasons.append("Above VWAP")
            elif cl < vw[i]:
                bear_votes += 1
                reasons.append("Below VWAP")
        if use_orb:
            if cl > orb_high:
                bull_votes += 1
                reasons.append("ORB Breakout")
            elif cl < orb_low:
                bear_votes += 1
                reasons.append("ORB Breakdown")
        if use_ema:
            if e_fast[i] > e_slow[i]:
                bull_votes += 1
                reasons.append(f"EMA{ema_fast}>EMA{ema_slow}")
            elif e_fast[i] < e_slow[i]:
                bear_votes += 1
                reasons.append(f"EMA{ema_fast}<EMA{ema_slow}")
        if use_rsi:
            if rsi_min <= r_arr[i] <= rsi_max:
                bull_votes += 1
                reasons.append(f"RSI {r_arr[i]:.0f}")
            elif (100 - rsi_max) <= r_arr[i] <= (100 - rsi_min):
                bear_votes += 1
                reasons.append(f"RSI {r_arr[i]:.0f}")

        direction = None
        if bull_votes >= min_agree and bull_votes > bear_votes:
            direction = "BUY"
        elif bear_votes >= min_agree and bear_votes > bull_votes:
            direction = "SHORT"

        if direction:
            buying_power = capital * leverage
            qty = max(1, math.floor(buying_power / cl))
            stop_dist = max(a_val * sl_atr_mult, cl * 0.0022)
            tp_dist = max(a_val * tp_atr_mult, stop_dist * 1.25)
            est_ch = compute_nse_intraday_charges(cl, cl + stop_dist, qty, direction, slippage_bps)
            if direction == "BUY":
                sl_p = cl - stop_dist
                tp_p = cl + tp_dist
            else:
                sl_p = cl + stop_dist
                tp_p = cl - tp_dist

            position = {
                "direction": direction,
                "entry_time": t_str,
                "entry": cl,
                "qty": qty,
                "sl": sl_p,
                "initial_sl": sl_p,
                "tp": tp_p,
                "risk_dist": stop_dist,
                "breakeven_pts": est_ch["breakeven_points"],
                "mfe": 0.0,
                "mae": 0.0,
                "reason": " + ".join(reasons[:3]),
            }

    # Metrics
    n = len(trades)
    wins = [t for t in trades if t["net_pnl"] > 0]
    losses = [t for t in trades if t["net_pnl"] <= 0]
    net_pnls = [t["net_pnl"] for t in trades]
    total_net = sum(net_pnls)
    total_gross = sum(t["gross_pnl"] for t in trades)
    total_charges = sum(t["total_charges"] for t in trades)
    gross_win = sum(t["net_pnl"] for t in wins)
    gross_loss = abs(sum(t["net_pnl"] for t in losses))
    profit_factor = round(gross_win / gross_loss, 2) if gross_loss > 0 else (9.99 if gross_win > 0 else 0.0)
    win_rate = round((len(wins) / n) * 100.0, 1) if n > 0 else 0.0
    expectancy = round(total_net / n, 2) if n > 0 else 0.0

    # Sharpe (trade-level annualized proxy)
    if n >= 2:
        mean = total_net / n
        var = sum((x - mean) ** 2 for x in net_pnls) / (n - 1)
        std = math.sqrt(var)
        sharpe = round((mean / std) * math.sqrt(252), 2) if std > 0 else 0.0
    else:
        sharpe = 0.0

    # Time-of-day heatmap
    buckets_order = ["09:15–10:00", "10:00–11:00", "11:00–12:30", "12:30–14:00", "14:00–15:15"]
    heatmap = []
    for b in buckets_order:
        bt = [t for t in trades if t["bucket"] == b]
        bw = sum(1 for t in bt if t["net_pnl"] > 0)
        heatmap.append(
            {
                "bucket": b,
                "trades": len(bt),
                "wins": bw,
                "win_rate": round((bw / len(bt)) * 100.0, 1) if bt else 0.0,
                "net_pnl": round(sum(t["net_pnl"] for t in bt), 2),
            }
        )

    return {
        "trades": trades,
        "equity_curve": equity_curve,
        "heatmap": heatmap,
        "metrics": {
            "total_trades": n,
            "wins": len(wins),
            "losses": len(losses),
            "win_rate": win_rate,
            "net_pnl": round(total_net, 2),
            "gross_pnl": round(total_gross, 2),
            "total_charges": round(total_charges, 2),
            "profit_factor": profit_factor,
            "expectancy": expectancy,
            "sharpe": sharpe,
            "max_drawdown": round(max_dd, 2),
            "return_pct": round((total_net / capital) * 100.0, 2) if capital > 0 else 0.0,
        },
    }


def main() -> None:
    payload = json.load(sys.stdin)
    candles = payload.get("candles") or []
    symbol = str(payload.get("symbol", "RELIANCE"))
    params = payload.get("params") or {}
    print(json.dumps(run_backtest(candles, symbol, params)))


if __name__ == "__main__":
    main()
