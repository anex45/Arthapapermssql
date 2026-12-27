"""Goal-First Multi-Strategy Trade Plan Generator.

Reads JSON on stdin, scores NSE stocks using combined strategies, reverse-calculates
exact gross targets after NSE fees & slippage, and returns 4 distinct ranked plans
tailored to Conservative, Balanced, Aggressive, and Minimum Capital profiles.
"""

from __future__ import annotations
import json
import math
import sys
from typing import Any, Dict, List

from common import (
    analyze_symbol,
    compute_nse_intraday_charges,
    solve_target_price_for_net_profit,
)


def build_leg(
    stock: Dict[str, Any],
    net_goal: float,
    leverage: float,
    slippage_bps: float,
    sl_atr_mult: float,
    max_capital_cap: float | None = None,
    mode: str = "goal_based",
) -> Dict[str, Any] | None:
    ltp = float(stock["ltp"])
    atr_val = max(float(stock["atr"]), ltp * 0.0025)
    direction = str(stock["direction"])
    is_buy = direction == "BUY"

    # Realistic intraday move target proportional to ATR (typically 0.45%–0.90%)
    if mode == "min_capital":
        # Use generous realistic move (2.0x ATR, capped at 1.35% so it stays achievable intraday)
        expected_move = min(atr_val * 2.1, ltp * 0.0135)
    else:
        expected_move = min(max(atr_val * 1.45, ltp * 0.0038), ltp * 0.0105)

    # Estimate qty needed to cover net_goal + ~22% fee buffer on expected_move
    raw_qty = max(1, math.ceil((net_goal * 1.28) / max(expected_move, 0.2)))

    # If user gave a hard capital cap, clamp qty to available buying power
    if max_capital_cap and max_capital_cap > 0:
        max_afford = math.floor((max_capital_cap * leverage) / ltp)
        if max_afford >= 1:
            qty = min(raw_qty, max_afford)
        else:
            qty = 1
    else:
        qty = raw_qty

    # Fine-tune qty upward if solved move exceeds realistic 2.4x ATR when uncapped
    solved = solve_target_price_for_net_profit(ltp, qty, net_goal, direction, slippage_bps)
    if (not max_capital_cap) and solved["move_points"] > atr_val * 2.2 and qty < 500:
        boost = math.ceil(solved["move_points"] / max(atr_val * 1.6, 0.2))
        qty = min(500, max(qty + 1, qty * boost))
        solved = solve_target_price_for_net_profit(ltp, qty, net_goal, direction, slippage_bps)

    stop_dist = round(max(atr_val * sl_atr_mult, ltp * 0.0022, solved["charges"]["breakeven_points"] * 1.5), 2)
    tick = 0.05
    if is_buy:
        sl_price = round(math.floor((ltp - stop_dist) / tick) * tick, 2)
        trailing_trigger = round(ltp + (solved["move_points"] * 0.55), 2)
    else:
        sl_price = round(math.ceil((ltp + stop_dist) / tick) * tick, 2)
        trailing_trigger = round(ltp - (solved["move_points"] * 0.55), 2)

    sl_calc = compute_nse_intraday_charges(ltp, sl_price, qty, direction, slippage_bps)
    capital_1x = round(ltp * qty, 2)
    margin_required = round(capital_1x / max(1.0, leverage), 2)
    target_atr_ratio = round(solved["move_points"] / atr_val, 2) if atr_val > 0 else 1.0
    max_loss_net = round(abs(sl_calc["net_pnl"]), 2)
    reward_risk = round(solved["charges"]["net_pnl"] / max(1.0, max_loss_net), 2)

    if target_atr_ratio <= 1.2:
        feasibility = "High"
    elif target_atr_ratio <= 2.0:
        feasibility = "Moderate"
    else:
        feasibility = "Stretch"

    agreeing_notes = [
        sig["note"]
        for sig in stock["signals"].values()
        if (direction == "BUY" and sig["signal"] > 0) or (direction == "SHORT" and sig["signal"] < 0)
    ]

    return {
        "symbol": stock["symbol"],
        "name": stock["name"],
        "sector": stock["sector"],
        "direction": direction,
        "qty": int(qty),
        "entry_price": round(ltp, 2),
        "target_price": solved["target_price"],
        "stop_loss": sl_price,
        "trailing_trigger": trailing_trigger,
        "move_points": solved["move_points"],
        "move_pct": solved["move_pct"],
        "breakeven_points": solved["charges"]["breakeven_points"],
        "capital_1x": capital_1x,
        "margin_required": margin_required,
        "leverage": leverage,
        "target_net_profit": round(solved["charges"]["net_pnl"], 2),
        "gross_profit_needed": solved["gross_needed"],
        "charges": solved["charges"],
        "max_loss_net": max_loss_net,
        "reward_risk": reward_risk,
        "atr": round(atr_val, 2),
        "target_atr_ratio": target_atr_ratio,
        "feasibility": feasibility,
        "confidence": stock["confidence"],
        "win_rate": stock["estimated_win_rate"],
        "regime": stock["regime"],
        "agreeing_strategies": stock["agreeing_strategies"],
        "total_strategies": stock["total_strategies"],
        "invalidation": stock["invalidation"],
        "strategy_reasons": agreeing_notes[:4],
    }


def main() -> None:
    payload = json.load(sys.stdin)
    daily_goal = max(1.0, float(payload.get("daily_profit_target", 100.0)))
    risk_tier = str(payload.get("risk_tier", "balanced")).lower()
    leverage = min(5.0, max(1.0, float(payload.get("leverage", 5.0))))
    capital_limit_raw = payload.get("capital_limit")
    capital_limit = float(capital_limit_raw) if capital_limit_raw not in (None, "", 0, "0") else None
    slippage_bps = float(payload.get("slippage_bps", 5.0))
    max_open = max(1, min(3, int(payload.get("max_open_positions", 3))))
    weights = payload.get("strategy_weights") or {}
    preferred_raw = payload.get("preferred_symbols") or []
    preferred_set = {str(s).upper() for s in preferred_raw if str(s).strip()}
    instruments: List[Dict[str, Any]] = payload.get("instruments", [])

    # Keep full analysis for matrix, optionally restrict plan candidates to user-selected stocks
    all_analyzed: List[Dict[str, Any]] = []
    for inst in instruments:
        candles = inst.get("candles") or []
        if len(candles) < 6:
            continue
        res = analyze_symbol(
            symbol=inst["symbol"],
            name=inst.get("name", inst["symbol"]),
            sector=inst.get("sector", "NSE"),
            candles=candles,
            weights=weights,
        )
        if res:
            all_analyzed.append(res)

    if preferred_set:
        analyzed = [s for s in all_analyzed if s["symbol"].upper() in preferred_set]
        if not analyzed:
            analyzed = all_analyzed
    else:
        analyzed = all_analyzed

    if not analyzed:
        print(json.dumps({"plans": [], "analyzed": [], "capital_profit_matrix": [], "error": "Insufficient candle data to generate plans."}))
        return

    # Sort primarily by absolute multi-strategy score + regime quality
    analyzed.sort(
        key=lambda x: (
            1 if x["action"] != "WAIT" else 0,
            x["confidence"],
            x["agreeing_strategies"],
            abs(x["score"]),
        ),
        reverse=True,
    )

    # Capital-to-Daily-Profit Matrix for chosen/all stocks
    matrix_capital = capital_limit if (capital_limit and capital_limit > 0) else 10000.0
    capital_profit_matrix: List[Dict[str, Any]] = []
    for st in analyzed:
        ltp = float(st["ltp"])
        atr_val = max(float(st["atr"]), ltp * 0.0025)
        qty_m = max(1, math.floor((matrix_capital * leverage) / max(ltp, 1.0)))
        direction_m = str(st["direction"])
        sign_m = 1.0 if direction_m == "BUY" else -1.0

        def scenario_net(atr_mult: float) -> Dict[str, float]:
            move = min(atr_val * atr_mult, ltp * 0.022)
            ex = max(0.05, ltp + sign_m * move)
            ch = compute_nse_intraday_charges(ltp, ex, qty_m, direction_m, slippage_bps)
            return {"net": ch["net_pnl"], "gross": ch["gross_pnl"], "charges": ch["total_charges"], "move_pct": round((move / ltp) * 100.0, 2)}

        cons_s = scenario_net(0.75)
        real_s = scenario_net(1.35)
        aggr_s = scenario_net(2.05)
        sl_move = max(atr_val * 1.1, ltp * 0.0025)
        sl_ch = compute_nse_intraday_charges(ltp, max(0.05, ltp - sign_m * sl_move), qty_m, direction_m, slippage_bps)
        # Capital needed specifically for this stock to clear daily_goal at realistic 1.35x ATR move
        goal_leg = build_leg(st, daily_goal, leverage, slippage_bps, sl_atr_mult=1.15, max_capital_cap=None)

        capital_profit_matrix.append({
            "symbol": st["symbol"],
            "sector": st["sector"],
            "direction": direction_m,
            "action": st["action"],
            "ltp": round(ltp, 2),
            "qty_for_capital": qty_m,
            "capital_used": round(matrix_capital, 2),
            "margin_needed_for_goal": goal_leg["margin_required"] if goal_leg else 0.0,
            "capital_1x_for_goal": goal_leg["capital_1x"] if goal_leg else 0.0,
            "qty_for_goal": goal_leg["qty"] if goal_leg else 1,
            "fees_for_goal": goal_leg["charges"]["total_charges"] if goal_leg else 0.0,
            "conservative_net": cons_s["net"],
            "realistic_net": real_s["net"],
            "aggressive_net": aggr_s["net"],
            "realistic_charges": real_s["charges"],
            "realistic_move_pct": real_s["move_pct"],
            "max_loss_sl": round(abs(sl_ch["net_pnl"]), 2),
            "confidence": st["confidence"],
            "win_rate": st["estimated_win_rate"],
            "atr_pct": st["atr_pct"],
        })

    # Prefer distinct sectors for diversification
    diversified: List[Dict[str, Any]] = []
    seen_sectors = set()
    for s in analyzed:
        if s["sector"] not in seen_sectors:
            diversified.append(s)
            seen_sectors.add(s["sector"])
    for s in analyzed:
        if s not in diversified:
            diversified.append(s)

    plans: List[Dict[str, Any]] = []

    def finalize_plan(
        plan_id: str,
        title: str,
        tier: str,
        subtitle: str,
        legs: List[Dict[str, Any]],
        why_bullets: List[str],
        fit_note: str,
    ) -> Dict[str, Any]:
        total_capital_1x = round(sum(l["capital_1x"] for l in legs), 2)
        total_margin = round(sum(l["margin_required"] for l in legs), 2)
        total_net = round(sum(l["target_net_profit"] for l in legs), 2)
        total_gross = round(sum(l["gross_profit_needed"] for l in legs), 2)
        total_charges = round(sum(l["charges"]["total_charges"] for l in legs), 2)
        total_risk = round(sum(l["max_loss_net"] for l in legs), 2)
        avg_win = round(sum(l["win_rate"] for l in legs) / len(legs), 1)
        avg_conf = round(sum(l["confidence"] for l in legs) / len(legs), 1)
        rr = round(total_net / max(1.0, total_risk), 2)
        recommended = (
            (risk_tier == "conservative" and tier == "Conservative")
            or (risk_tier == "balanced" and tier == "Balanced")
            or (risk_tier == "aggressive" and tier == "Aggressive")
        )
        return {
            "id": plan_id,
            "title": title,
            "tier": tier,
            "subtitle": subtitle,
            "recommended": recommended,
            "goal_target_net": round(daily_goal, 2),
            "expected_net_profit": total_net,
            "gross_profit_needed": total_gross,
            "total_charges": total_charges,
            "total_capital_1x": total_capital_1x,
            "total_margin_required": total_margin,
            "leverage": leverage,
            "max_loss_net": total_risk,
            "reward_risk": rr,
            "avg_win_rate": avg_win,
            "avg_confidence": avg_conf,
            "why_plan": why_bullets,
            "risk_fit_note": fit_note,
            "within_capital_cap": True if capital_limit is None else total_margin <= capital_limit * 1.05,
            "legs": legs,
        }

    # Option A: Conservative (Split across 2 distinct-sector stocks if allowed)
    cons_count = min(2, max_open, len(diversified))
    cons_split = daily_goal / cons_count
    cons_cap = (capital_limit / cons_count) if capital_limit else None
    cons_lev = min(leverage, 2.0)
    cons_legs = [
        build_leg(s, cons_split, cons_lev, slippage_bps, sl_atr_mult=1.05, max_capital_cap=cons_cap)
        for s in diversified[:cons_count]
    ]
    cons_legs = [l for l in cons_legs if l]
    if cons_legs:
        plans.append(
            finalize_plan(
                "plan_conservative",
                "Split Capital Guard",
                "Conservative",
                f"{len(cons_legs)} distinct sectors · {cons_lev:.0f}x capped leverage",
                cons_legs,
                [
                    f"Splits your ₹{daily_goal:.0f} net goal into ₹{cons_split:.0f} per stock across {len(cons_legs)} sectors to cut single-stock surprise risk.",
                    f"Caps leverage at {cons_lev:.0f}x to keep swings gentle and stop-loss damage strictly contained.",
                    f"Uses the highest-confluence setups ({cons_legs[0]['agreeing_strategies']}/{cons_legs[0]['total_strategies']} strategies aligned).",
                ],
                "Best when capital preservation matters more than speed. Needs slightly more cash because leverage is capped.",
            )
        )

    # Option B: Balanced (Top 1 stock, user leverage, ATR-realistic target)
    bal_stock = diversified[0]
    bal_leg = build_leg(bal_stock, daily_goal, leverage, slippage_bps, sl_atr_mult=1.15, max_capital_cap=capital_limit)
    if bal_leg:
        plans.append(
            finalize_plan(
                "plan_balanced",
                "Top Confluence Single",
                "Balanced",
                f"1 primary stock · {leverage:.0f}x MIS · ATR-tuned",
                [bal_leg],
                [
                    f"{bal_stock['symbol']} holds the strongest combined score ({bal_stock['confidence']:.0f}% confidence, {bal_stock['agreeing_strategies']}/{bal_stock['total_strategies']} strategies agree).",
                    f"To earn ₹{daily_goal:.0f} net after ₹{bal_leg['charges']['total_charges']:.2f} in NSE fees + slippage, the target is set to ₹{bal_leg['target_price']:.2f} ({bal_leg['move_pct']:.2f}% move, {bal_leg['target_atr_ratio']:.2f}x ATR).",
                    f"Breakeven lock triggers at ₹{bal_leg['trailing_trigger']:.2f} so profits are protected once halfway to goal.",
                ],
                "Ideal balance between tax efficiency (only one pair of brokerage legs) and realistic intraday target distance.",
            )
        )

    # Option C: Aggressive (Highest RVOL / momentum mover, tighter SL, higher R:R)
    agg_candidates = sorted(analyzed, key=lambda x: (x["rvol"], x["atr_pct"], x["confidence"]), reverse=True)
    agg_stock = agg_candidates[0]
    if len(agg_candidates) > 1 and agg_stock["symbol"] == bal_stock["symbol"]:
        agg_stock = agg_candidates[1]
    agg_leg = build_leg(agg_stock, daily_goal, min(5.0, max(leverage, 4.0)), slippage_bps, sl_atr_mult=0.85, max_capital_cap=capital_limit)
    if agg_leg:
        plans.append(
            finalize_plan(
                "plan_aggressive",
                "Momentum RVOL Breakout",
                "Aggressive",
                f"High-RVOL mover ({agg_stock['rvol']:.2f}x) · tight stop",
                [agg_leg],
                [
                    f"Selects {agg_stock['symbol']} for elevated volatility (ATR {agg_stock['atr_pct']:.2f}%) and relative volume ({agg_stock['rvol']:.2f}x avg) so ₹{daily_goal:.0f} can hit faster.",
                    f"Uses a tighter {0.85:.2f}x ATR stop-loss at ₹{agg_leg['stop_loss']:.2f} to keep reward-to-risk favorable ({agg_leg['reward_risk']:.2f}x).",
                    "Avoid activating during choppy ADX regimes to prevent rapid stop-outs.",
                ],
                "Suits traders comfortable with tighter stops and faster price swings in exchange for quicker goal completion.",
            )
        )

    # Option D: Minimum Capital Required (Exact lowest cash needed to clear daily net target)
    min_candidates = sorted(
        analyzed,
        key=lambda x: (x["atr_pct"], x["confidence"]),
        reverse=True,
    )
    min_stock = min_candidates[0]
    min_leg = build_leg(min_stock, daily_goal, 5.0, slippage_bps, sl_atr_mult=1.2, max_capital_cap=None, mode="min_capital")
    if min_leg:
        plans.append(
            finalize_plan(
                "plan_min_capital",
                "Minimum Capital Estimator",
                "Low Capital",
                f"Smallest ₹ margin at 5x MIS to clear ₹{daily_goal:.0f} net",
                [min_leg],
                [
                    f"Shows the practical minimum margin (~₹{min_leg['margin_required']:,.2f} at 5x MIS, ₹{min_leg['capital_1x']:,.2f} 1x value) needed to clear ₹{daily_goal:.0f} after ₹{min_leg['charges']['total_charges']:.2f} charges.",
                    f"Requires a {min_leg['move_pct']:.2f}% move ({min_leg['target_atr_ratio']:.2f}x ATR) in {min_stock['symbol']} — feasibility rated {min_leg['feasibility']}.",
                    "Smaller capital forces larger % moves, so charges become a bigger drag if the trade exits early.",
                ],
                "Use this option to understand the true capital floor before funding an account for your daily target.",
            )
        )

    # Aggregate market regime
    bull_count = sum(1 for s in analyzed if s["regime"] == "TRENDING_BULL")
    bear_count = sum(1 for s in analyzed if s["regime"] == "TRENDING_BEAR")
    chop_count = sum(1 for s in analyzed if s["regime"] == "CHOPPY")
    if bull_count > bear_count and bull_count >= chop_count:
        overall_regime = "TRENDING_BULL"
    elif bear_count > bull_count and bear_count >= chop_count:
        overall_regime = "TRENDING_BEAR"
    else:
        overall_regime = "CHOPPY"

    print(
        json.dumps(
            {
                "overall_regime": overall_regime,
                "regime_counts": {"bull": bull_count, "bear": bear_count, "choppy": chop_count},
                "daily_goal": round(daily_goal, 2),
                "risk_tier": risk_tier,
                "leverage": leverage,
                "slippage_bps": slippage_bps,
                "plans": plans,
                "capital_profit_matrix": capital_profit_matrix,
                "ranked_stocks": analyzed,
            }
        )
    )


if __name__ == "__main__":
    main()
