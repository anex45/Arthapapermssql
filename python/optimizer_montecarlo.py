"""Parameter grid sweep optimizer and Monte Carlo trade-order stress tester."""

from __future__ import annotations
import json
import random
import sys
from typing import Any, Dict, List

from backtest_engine import run_backtest


def monte_carlo_simulation(
    trade_pnls: List[float],
    starting_capital: float,
    daily_goal: float,
    iterations: int = 500,
    seed: int = 42,
) -> Dict[str, Any]:
    if not trade_pnls:
        return {
            "iterations": 0,
            "paths": [],
            "summary": {
                "p5_final": starting_capital,
                "p50_final": starting_capital,
                "p95_final": starting_capital,
                "median_max_dd": 0.0,
                "worst_max_dd": 0.0,
                "prob_profit": 0.0,
                "prob_hit_goal": 0.0,
                "prob_ruin": 0.0,
            },
        }

    rng = random.Random(seed)
    n_trades = len(trade_pnls)
    steps: List[List[float]] = [[] for _ in range(n_trades + 1)]
    final_vals: List[float] = []
    max_dds: List[float] = []
    hit_goal = 0
    ruin_count = 0
    profit_count = 0
    ruin_floor = starting_capital * 0.85

    for _ in range(iterations):
        # Bootstrap resample with slight jitter to stress-test slippage variance
        sample = [rng.choice(trade_pnls) * rng.uniform(0.92, 1.08) for _ in range(n_trades)]
        eq = starting_capital
        peak = starting_capital
        mdd = 0.0
        steps[0].append(eq)
        reached = False
        ruined = False
        for i, pnl in enumerate(sample, start=1):
            eq += pnl
            if eq - starting_capital >= daily_goal:
                reached = True
            if eq <= ruin_floor:
                ruined = True
            peak = max(peak, eq)
            mdd = max(mdd, peak - eq)
            steps[i].append(eq)
        final_vals.append(eq)
        max_dds.append(mdd)
        if eq > starting_capital:
            profit_count += 1
        if reached:
            hit_goal += 1
        if ruined:
            ruin_count += 1

    def pct(arr: List[float], p: float) -> float:
        s = sorted(arr)
        idx = min(len(s) - 1, max(0, int((p / 100.0) * (len(s) - 1))))
        return round(s[idx], 2)

    paths = []
    for step_idx in range(n_trades + 1):
        col = steps[step_idx]
        paths.append(
            {
                "trade": step_idx,
                "p5": pct(col, 5),
                "p25": pct(col, 25),
                "p50": pct(col, 50),
                "p75": pct(col, 75),
                "p95": pct(col, 95),
            }
        )

    return {
        "iterations": iterations,
        "paths": paths,
        "summary": {
            "p5_final": pct(final_vals, 5),
            "p50_final": pct(final_vals, 50),
            "p95_final": pct(final_vals, 95),
            "median_max_dd": pct(max_dds, 50),
            "worst_max_dd": pct(max_dds, 95),
            "prob_profit": round((profit_count / iterations) * 100.0, 1),
            "prob_hit_goal": round((hit_goal / iterations) * 100.0, 1),
            "prob_ruin": round((ruin_count / iterations) * 100.0, 1),
        },
    }


def main() -> None:
    payload = json.load(sys.stdin)
    mode = str(payload.get("mode", "optimize"))
    candles = payload.get("candles") or []
    symbol = str(payload.get("symbol", "RELIANCE"))
    capital = float(payload.get("capital", 10000.0))
    leverage = float(payload.get("leverage", 5.0))
    slippage_bps = float(payload.get("slippage_bps", 5.0))
    daily_goal = float(payload.get("daily_goal", 100.0))
    iterations = min(2000, max(100, int(payload.get("iterations", 500))))

    if mode == "montecarlo":
        trade_pnls = [float(x) for x in (payload.get("trade_pnls") or [])]
        if not trade_pnls and candles:
            bt = run_backtest(candles, symbol, payload.get("params") or {"capital": capital, "leverage": leverage, "slippage_bps": slippage_bps})
            trade_pnls = [float(t["net_pnl"]) for t in bt["trades"]]
        res = monte_carlo_simulation(trade_pnls, capital, daily_goal, iterations)
        print(json.dumps(res))
        return

    # Parameter grid sweep
    ema_pairs = [(5, 13), (9, 21), (12, 26)]
    sl_mults = [0.9, 1.2, 1.5]
    tp_mults = [1.5, 2.0, 2.6]
    min_agrees = [2, 3]

    leaderboard: List[Dict[str, Any]] = []
    for fast, slow in ema_pairs:
        for sl_m in sl_mults:
            for tp_m in tp_mults:
                if tp_m <= sl_m:
                    continue
                for ma in min_agrees:
                    params = {
                        "capital": capital,
                        "leverage": leverage,
                        "slippage_bps": slippage_bps,
                        "ema_fast": fast,
                        "ema_slow": slow,
                        "sl_atr_mult": sl_m,
                        "tp_atr_mult": tp_m,
                        "min_agree": ma,
                        "trailing_enabled": True,
                        "use_vwap": True,
                        "use_orb": True,
                        "use_ema": True,
                        "use_rsi": True,
                    }
                    bt = run_backtest(candles, symbol, params)
                    m = bt["metrics"]
                    if not m or m["total_trades"] == 0:
                        continue
                    composite = (
                        m["net_pnl"] * 0.45
                        + m["profit_factor"] * 28.0
                        + m["win_rate"] * 0.65
                        - m["max_drawdown"] * 0.35
                    )
                    leaderboard.append(
                        {
                            "params": {
                                "ema_fast": fast,
                                "ema_slow": slow,
                                "sl_atr_mult": sl_m,
                                "tp_atr_mult": tp_m,
                                "min_agree": ma,
                            },
                            "metrics": m,
                            "score": round(composite, 2),
                            "trade_pnls": [t["net_pnl"] for t in bt["trades"]],
                            "equity_curve": bt["equity_curve"],
                            "heatmap": bt["heatmap"],
                        }
                    )

    leaderboard.sort(key=lambda r: r["score"], reverse=True)
    top = leaderboard[:12]
    best_pnls = top[0]["trade_pnls"] if top else []
    mc = monte_carlo_simulation(best_pnls, capital, daily_goal, iterations)

    # Trim internal raw list before returning
    for row in top:
        row.pop("trade_pnls", None)

    print(
        json.dumps(
            {
                "symbol": symbol,
                "tested_combinations": len(leaderboard),
                "leaderboard": top,
                "monte_carlo": mc,
            }
        )
    )


if __name__ == "__main__":
    main()
