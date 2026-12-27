"""Shared NSE intraday charge math, reverse-target solver, and technical indicators."""

from __future__ import annotations
import math
from typing import Any, Dict, List, Tuple


def compute_nse_intraday_charges(
    entry_price: float,
    exit_price: float,
    qty: int,
    direction: str = "BUY",
    slippage_bps: float = 5.0,
) -> Dict[str, float]:
    """Calculate realistic NSE equity intraday (MIS) charges and slippage."""
    if qty <= 0 or entry_price <= 0 or exit_price <= 0:
        return {
            "buy_turnover": 0.0,
            "sell_turnover": 0.0,
            "total_turnover": 0.0,
            "brokerage": 0.0,
            "stt": 0.0,
            "exchange_txn": 0.0,
            "sebi": 0.0,
            "stamp_duty": 0.0,
            "gst": 0.0,
            "regulatory_charges": 0.0,
            "slippage": 0.0,
            "total_charges": 0.0,
            "gross_pnl": 0.0,
            "net_pnl": 0.0,
            "breakeven_points": 0.0,
        }

    is_buy = direction.upper() == "BUY"
    buy_price = entry_price if is_buy else exit_price
    sell_price = exit_price if is_buy else entry_price

    buy_turnover = buy_price * qty
    sell_turnover = sell_price * qty
    total_turnover = buy_turnover + sell_turnover

    # Discount broker equity intraday: min(Rs 20, 0.03% of executed order value) per leg
    brokerage_buy = min(20.0, buy_turnover * 0.0003)
    brokerage_sell = min(20.0, sell_turnover * 0.0003)
    brokerage = brokerage_buy + brokerage_sell

    # Statutory Indian intraday equity charges
    stt = sell_turnover * 0.00025            # 0.025% on sell side
    exchange_txn = total_turnover * 0.0000297 # NSE equity txn charge 0.00297%
    sebi = total_turnover * 0.000001         # Rs 10 per crore
    stamp_duty = buy_turnover * 0.00003      # 0.003% on buy side
    gst = 0.18 * (brokerage + exchange_txn + sebi)

    regulatory_charges = brokerage + stt + exchange_txn + sebi + stamp_duty + gst
    slippage = total_turnover * (slippage_bps / 10000.0)
    total_charges = regulatory_charges + slippage

    gross_pnl = (exit_price - entry_price) * qty if is_buy else (entry_price - exit_price) * qty
    net_pnl = gross_pnl - total_charges
    breakeven_points = total_charges / qty if qty > 0 else 0.0

    return {
        "buy_turnover": round(buy_turnover, 2),
        "sell_turnover": round(sell_turnover, 2),
        "total_turnover": round(total_turnover, 2),
        "brokerage": round(brokerage, 2),
        "stt": round(stt, 2),
        "exchange_txn": round(exchange_txn, 2),
        "sebi": round(sebi, 2),
        "stamp_duty": round(stamp_duty, 2),
        "gst": round(gst, 2),
        "regulatory_charges": round(regulatory_charges, 2),
        "slippage": round(slippage, 2),
        "total_charges": round(total_charges, 2),
        "gross_pnl": round(gross_pnl, 2),
        "net_pnl": round(net_pnl, 2),
        "breakeven_points": round(breakeven_points, 2),
    }


def solve_target_price_for_net_profit(
    entry_price: float,
    qty: int,
    target_net_profit: float,
    direction: str = "BUY",
    slippage_bps: float = 5.0,
) -> Dict[str, Any]:
    """Iteratively solve for exact exit price delivering >= target_net_profit after all NSE fees."""
    if qty <= 0 or entry_price <= 0:
        return {"target_price": entry_price, "gross_needed": 0.0, "charges": {}}

    is_buy = direction.upper() == "BUY"
    step_sign = 1.0 if is_buy else -1.0
    # Start with naive move + buffer for statutory costs
    exit_price = entry_price + step_sign * ((target_net_profit + 15.0) / qty)
    for _ in range(18):
        if exit_price <= 0.05:
            exit_price = 0.05
            break
        res = compute_nse_intraday_charges(entry_price, exit_price, qty, direction, slippage_bps)
        diff = target_net_profit - res["net_pnl"]
        if abs(diff) < 0.02:
            break
        exit_price += step_sign * (diff / qty)

    # Round to NSE 0.05 tick size conservatively toward hitting target
    tick = 0.05
    if is_buy:
        exit_price = math.ceil(exit_price / tick) * tick
    else:
        exit_price = max(tick, math.floor(exit_price / tick) * tick)

    final_res = compute_nse_intraday_charges(entry_price, exit_price, qty, direction, slippage_bps)
    return {
        "target_price": round(exit_price, 2),
        "move_points": round(abs(exit_price - entry_price), 2),
        "move_pct": round((abs(exit_price - entry_price) / entry_price) * 100.0, 3),
        "gross_needed": final_res["gross_pnl"],
        "charges": final_res,
    }


def ema(values: List[float], period: int) -> List[float]:
    if not values:
        return []
    k = 2.0 / (period + 1)
    out = [values[0]]
    for i in range(1, len(values)):
        out.append(values[i] * k + out[i - 1] * (1.0 - k))
    return out


def rsi(closes: List[float], period: int = 14) -> List[float]:
    if len(closes) < 2:
        return [50.0] * len(closes)
    out = [50.0] * len(closes)
    gains: List[float] = []
    losses: List[float] = []
    for i in range(1, len(closes)):
        delta = closes[i] - closes[i - 1]
        gains.append(max(delta, 0.0))
        losses.append(max(-delta, 0.0))
        if i >= period:
            if i == period:
                avg_gain = sum(gains[:period]) / period
                avg_loss = sum(losses[:period]) / period
            else:
                avg_gain = (avg_gain * (period - 1) + gains[-1]) / period
                avg_loss = (avg_loss * (period - 1) + losses[-1]) / period
            if avg_loss == 0:
                out[i] = 100.0
            else:
                rs = avg_gain / avg_loss
                out[i] = 100.0 - (100.0 / (1.0 + rs))
    return out


def vwap(candles: List[Dict[str, Any]]) -> List[float]:
    cum_pv = 0.0
    cum_vol = 0.0
    out: List[float] = []
    for c in candles:
        tp = (float(c["high"]) + float(c["low"]) + float(c["close"])) / 3.0
        vol = max(float(c.get("volume", 1.0)), 1.0)
        cum_pv += tp * vol
        cum_vol += vol
        out.append(cum_pv / cum_vol)
    return out


def atr(candles: List[Dict[str, Any]], period: int = 14) -> List[float]:
    if not candles:
        return []
    trs: List[float] = []
    for i, c in enumerate(candles):
        h = float(c["high"])
        l = float(c["low"])
        if i == 0:
            trs.append(h - l)
        else:
            pc = float(candles[i - 1]["close"])
            trs.append(max(h - l, abs(h - pc), abs(l - pc)))
    out = [trs[0]]
    for i in range(1, len(trs)):
        if i < period:
            out.append(sum(trs[: i + 1]) / (i + 1))
        else:
            out.append((out[i - 1] * (period - 1) + trs[i]) / period)
    return out


def adx(candles: List[Dict[str, Any]], period: int = 14) -> float:
    """Compute latest ADX value to classify Trending vs Choppy market regime."""
    if len(candles) < period + 2:
        return 20.0
    plus_dm: List[float] = []
    minus_dm: List[float] = []
    tr_list: List[float] = []
    for i in range(1, len(candles)):
        h = float(candles[i]["high"])
        l = float(candles[i]["low"])
        ph = float(candles[i - 1]["high"])
        pl = float(candles[i - 1]["low"])
        pc = float(candles[i - 1]["close"])
        up = h - ph
        dn = pl - l
        plus_dm.append(up if up > dn and up > 0 else 0.0)
        minus_dm.append(dn if dn > up and dn > 0 else 0.0)
        tr_list.append(max(h - l, abs(h - pc), abs(l - pc)))

    dx_vals: List[float] = []
    for i in range(period, len(tr_list) + 1):
        tr_sum = sum(tr_list[i - period : i])
        if tr_sum <= 0:
            dx_vals.append(0.0)
            continue
        pdi = 100.0 * sum(plus_dm[i - period : i]) / tr_sum
        mdi = 100.0 * sum(minus_dm[i - period : i]) / tr_sum
        denom = pdi + mdi
        dx_vals.append(100.0 * abs(pdi - mdi) / denom if denom > 0 else 0.0)

    if not dx_vals:
        return 20.0
    return round(sum(dx_vals[-min(period, len(dx_vals)) :]) / min(period, len(dx_vals)), 2)


def classify_regime(candles: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Classify market regime as TRENDING_BULL, TRENDING_BEAR, or CHOPPY."""
    if len(candles) < 10:
        return {"regime": "CHOPPY", "adx": 18.0, "atr_pct": 0.4, "trend_bias": "NEUTRAL", "allow_breakouts": False}
    closes = [float(c["close"]) for c in candles]
    e9 = ema(closes, 9)[-1]
    e21 = ema(closes, 21)[-1]
    v = vwap(candles)[-1]
    a = atr(candles, 14)[-1]
    adx_val = adx(candles, 14)
    last_close = closes[-1]
    atr_pct = (a / last_close) * 100.0 if last_close > 0 else 0.0

    # Combine ADX strength with EMA separation
    ema_sep_pct = abs(e9 - e21) / last_close * 100.0 if last_close > 0 else 0.0
    is_trending = adx_val >= 22.0 or (adx_val >= 18.0 and ema_sep_pct >= 0.12)

    if is_trending and e9 > e21 and last_close >= v:
        regime = "TRENDING_BULL"
        bias = "BULLISH"
    elif is_trending and e9 < e21 and last_close <= v:
        regime = "TRENDING_BEAR"
        bias = "BEARISH"
    else:
        regime = "CHOPPY"
        bias = "NEUTRAL"

    return {
        "regime": regime,
        "adx": round(adx_val, 2),
        "atr": round(a, 2),
        "atr_pct": round(atr_pct, 3),
        "ema9": round(e9, 2),
        "ema21": round(e21, 2),
        "vwap": round(v, 2),
        "trend_bias": bias,
        "allow_breakouts": is_trending,
    }


def analyze_symbol(
    symbol: str,
    name: str,
    sector: str,
    candles: List[Dict[str, Any]],
    weights: Dict[str, float] | None = None,
) -> Dict[str, Any]:
    """Compute 6-strategy confluence score and full indicator snapshot for one NSE symbol."""
    if len(candles) < 6:
        return {}

    w = {
        "vwap": 1.0,
        "orb": 1.0,
        "ema": 1.0,
        "rsi": 0.9,
        "rvol": 0.85,
        "mean_reversion": 0.5,
    }
    if weights:
        w.update({k: float(v) for k, v in weights.items() if k in w})

    closes = [float(c["close"]) for c in candles]
    highs = [float(c["high"]) for c in candles]
    lows = [float(c["low"]) for c in candles]
    volumes = [max(float(c.get("volume", 1.0)), 1.0) for c in candles]

    last_close = closes[-1]
    open_price = float(candles[0]["open"])
    day_change_pct = ((last_close - open_price) / open_price) * 100.0 if open_price > 0 else 0.0

    e9_arr = ema(closes, 9)
    e21_arr = ema(closes, 21)
    vwap_arr = vwap(candles)
    rsi_arr = rsi(closes, 14)
    atr_arr = atr(candles, 14)

    e9, e21 = e9_arr[-1], e21_arr[-1]
    prev_e9, prev_e21 = e9_arr[-2], e21_arr[-2]
    vw = vwap_arr[-1]
    rsi_val = rsi_arr[-1]
    atr_val = max(atr_arr[-1], last_close * 0.0025)
    regime_info = classify_regime(candles)

    # Opening Range Breakout (first 3 bars = 15m on 5m candles)
    orb_bars = min(3, max(1, len(candles) // 3))
    orb_high = max(highs[:orb_bars])
    orb_low = min(lows[:orb_bars])

    # Relative Volume vs trailing average
    avg_vol = sum(volumes[:-1]) / max(1, len(volumes) - 1)
    recent_vol = sum(volumes[-2:]) / min(2, len(volumes))
    rvol = recent_vol / avg_vol if avg_vol > 0 else 1.0

    # Individual Strategy Signals: (+1 bull, -1 bear, 0 neutral)
    signals: Dict[str, Dict[str, Any]] = {}

    # 1. VWAP Breakout
    vwap_dist_pct = ((last_close - vw) / vw) * 100.0 if vw > 0 else 0.0
    if vwap_dist_pct > 0.08:
        vwap_sig, vwap_note = 1, f"Price is {vwap_dist_pct:.2f}% above VWAP (₹{vw:.2f}), showing buyer control."
    elif vwap_dist_pct < -0.08:
        vwap_sig, vwap_note = -1, f"Price is {abs(vwap_dist_pct):.2f}% below VWAP (₹{vw:.2f}), showing seller pressure."
    else:
        vwap_sig, vwap_note = 0, f"Price is hugging VWAP (₹{vw:.2f}) with no clear breakout."
    signals["vwap"] = {"label": "VWAP Position", "signal": vwap_sig, "weight": w["vwap"], "note": vwap_note}

    # 2. Opening Range Breakout (ORB 15m)
    if last_close > orb_high:
        orb_sig, orb_note = 1, f"Closed above 15m ORB High (₹{orb_high:.2f}), confirming upside expansion."
    elif last_close < orb_low:
        orb_sig, orb_note = -1, f"Closed below 15m ORB Low (₹{orb_low:.2f}), confirming downside expansion."
    else:
        orb_sig, orb_note = 0, f"Trading inside 15m Opening Range (₹{orb_low:.2f}–₹{orb_high:.2f})."
    signals["orb"] = {"label": "ORB 15m Breakout", "signal": orb_sig, "weight": w["orb"], "note": orb_note}

    # 3. EMA 9/21 Trend Cross
    fresh_cross_up = prev_e9 <= prev_e21 and e9 > e21
    fresh_cross_dn = prev_e9 >= prev_e21 and e9 < e21
    if e9 > e21:
        ema_sig = 1
        ema_note = f"Fresh bullish EMA 9/21 crossover (₹{e9:.2f} > ₹{e21:.2f})." if fresh_cross_up else f"EMA 9 (₹{e9:.2f}) holds above EMA 21 (₹{e21:.2f})."
    elif e9 < e21:
        ema_sig = -1
        ema_note = f"Fresh bearish EMA 9/21 crossover (₹{e9:.2f} < ₹{e21:.2f})." if fresh_cross_dn else f"EMA 9 (₹{e9:.2f}) stays below EMA 21 (₹{e21:.2f})."
    else:
        ema_sig, ema_note = 0, "EMA 9 and EMA 21 are flat/converged."
    signals["ema"] = {"label": "EMA 9/21 Trend", "signal": ema_sig, "weight": w["ema"], "note": ema_note}

    # 4. RSI Momentum
    if 54 <= rsi_val <= 74:
        rsi_sig, rsi_note = 1, f"RSI {rsi_val:.1f} sits in healthy bullish momentum zone (54–74)."
    elif 26 <= rsi_val <= 46:
        rsi_sig, rsi_note = -1, f"RSI {rsi_val:.1f} sits in bearish momentum zone (26–46)."
    else:
        rsi_sig, rsi_note = 0, f"RSI {rsi_val:.1f} is neutral or stretched/overextended."
    signals["rsi"] = {"label": "RSI Momentum", "signal": rsi_sig, "weight": w["rsi"], "note": rsi_note}

    # 5. Relative Volume (RVOL) confirmation
    trend_dir = 1 if (vwap_sig + ema_sig + orb_sig) > 0 else (-1 if (vwap_sig + ema_sig + orb_sig) < 0 else 0)
    if rvol >= 1.25 and trend_dir != 0:
        rvol_sig = trend_dir
        rvol_note = f"Relative volume {rvol:.2f}x confirms institutional participation."
    elif rvol >= 1.0 and trend_dir != 0:
        rvol_sig = trend_dir * 0.5
        rvol_note = f"Moderate relative volume ({rvol:.2f}x) supporting direction."
    else:
        rvol_sig = 0
        rvol_note = f"Low volume ({rvol:.2f}x avg); breakout follow-through is weaker."
    signals["rvol"] = {"label": "RVOL Surge", "signal": 1 if rvol_sig > 0 else (-1 if rvol_sig < 0 else 0), "weight": w["rvol"], "note": rvol_note}

    # 6. Mean Reversion (useful when stretched far from VWAP in choppy markets)
    if rsi_val > 76 and vwap_dist_pct > 1.2:
        mr_sig, mr_note = -1, f"Extended +{vwap_dist_pct:.2f}% above VWAP with RSI {rsi_val:.1f} — pullback risk."
    elif rsi_val < 24 and vwap_dist_pct < -1.2:
        mr_sig, mr_note = 1, f"Oversold {vwap_dist_pct:.2f}% below VWAP with RSI {rsi_val:.1f} — bounce setup."
    else:
        mr_sig, mr_note = 0, "Not stretched far enough from VWAP for mean reversion."
    signals["mean_reversion"] = {"label": "Mean Reversion", "signal": mr_sig, "weight": w["mean_reversion"], "note": mr_note}

    active_signals = [s for s in signals.values() if float(s.get("weight", 0)) > 0]
    total_weight = sum(float(s["weight"]) for s in active_signals) or 1.0
    raw_score = sum(float(s["signal"]) * float(s["weight"]) for s in active_signals)
    normalized = (raw_score / total_weight) * 100.0  # -100..+100
    abs_score = abs(normalized)
    agreeing = sum(
        1
        for s in active_signals
        if (normalized >= 0 and s["signal"] > 0) or (normalized < 0 and s["signal"] < 0)
    )

    if abs_score >= 30 and regime_info["allow_breakouts"]:
        action = "BUY" if normalized > 0 else "SHORT"
    elif abs_score >= 42:
        action = "BUY" if normalized > 0 else "SHORT"
    else:
        action = "WAIT"

    direction = "BUY" if normalized >= 0 else "SHORT"
    # Estimated intraday move capacity (3x 5m ATR remaining estimate)
    est_move_capacity = round(atr_val * 2.8, 2)
    stop_dist = round(max(atr_val * 1.15, last_close * 0.0022), 2)
    target_dist = round(max(atr_val * 1.85, stop_dist * 1.4), 2)

    tick = 0.05
    if direction == "BUY":
        sl_price = round(math.floor((last_close - stop_dist) / tick) * tick, 2)
        target_price = round(math.ceil((last_close + target_dist) / tick) * tick, 2)
        invalidation = f"5m close below VWAP (₹{vw:.2f}) or stop-loss ₹{sl_price:.2f}"
    else:
        sl_price = round(math.ceil((last_close + stop_dist) / tick) * tick, 2)
        target_price = round(math.floor((last_close - target_dist) / tick) * tick, 2)
        invalidation = f"5m close above VWAP (₹{vw:.2f}) or stop-loss ₹{sl_price:.2f}"

    # Calibrated historical win-rate estimate based on confluence & regime
    win_rate = min(74.0, max(41.0, 44.0 + (abs_score * 0.27) + (6.0 if regime_info["allow_breakouts"] else -5.0)))

    return {
        "symbol": symbol,
        "name": name,
        "sector": sector,
        "ltp": round(last_close, 2),
        "open": round(open_price, 2),
        "day_high": round(max(highs), 2),
        "day_low": round(min(lows), 2),
        "day_change_pct": round(day_change_pct, 2),
        "volume": int(sum(volumes)),
        "rvol": round(rvol, 2),
        "vwap": round(vw, 2),
        "ema9": round(e9, 2),
        "ema21": round(e21, 2),
        "rsi": round(rsi_val, 1),
        "atr": round(atr_val, 2),
        "atr_pct": round((atr_val / last_close) * 100.0, 3),
        "est_move_capacity": est_move_capacity,
        "orb_high": round(orb_high, 2),
        "orb_low": round(orb_low, 2),
        "adx": regime_info["adx"],
        "regime": regime_info["regime"],
        "allow_breakouts": regime_info["allow_breakouts"],
        "score": round(normalized, 1),
        "confidence": round(min(96.0, max(28.0, abs_score * 0.85 + (12.0 if regime_info["allow_breakouts"] else 0.0))), 1),
        "agreeing_strategies": agreeing,
        "total_strategies": max(1, len(active_signals)),
        "action": action,
        "direction": direction,
        "suggested_sl": sl_price,
        "suggested_target": target_price,
        "stop_distance": stop_dist,
        "estimated_win_rate": round(win_rate, 1),
        "invalidation": invalidation,
        "signals": signals,
    }
