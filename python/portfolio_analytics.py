"""Enterprise Portfolio Analytics: pairwise return correlation matrix, parametric VaR, and volatility ranking."""

from __future__ import annotations
import json
import math
import sys
from typing import Any, Dict, List


def compute_returns(candles: List[Dict[str, Any]]) -> List[float]:
    closes = [float(c["close"]) for c in candles if float(c["close"]) > 0]
    out: List[float] = []
    for i in range(1, len(closes)):
        out.append((closes[i] - closes[i - 1]) / closes[i - 1])
    return out


def pearson(x: List[float], y: List[float]) -> float:
    n = min(len(x), len(y))
    if n < 3:
        return 0.0
    xs = x[-n:]
    ys = y[-n:]
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((a - mx) * (b - my) for a, b in zip(xs, ys))
    dx = math.sqrt(sum((a - mx) ** 2 for a in xs))
    dy = math.sqrt(sum((b - my) ** 2 for b in ys))
    if dx == 0 or dy == 0:
        return 0.0
    return max(-1.0, min(1.0, num / (dx * dy)))


def main() -> None:
    payload = json.load(sys.stdin)
    instruments: List[Dict[str, Any]] = payload.get("instruments") or []
    positions: List[Dict[str, Any]] = payload.get("positions") or []
    leverage = max(1.0, float(payload.get("leverage", 5.0)))

    symbols: List[str] = []
    returns_map: Dict[str, List[float]] = {}
    vol_rows: List[Dict[str, Any]] = []

    for inst in instruments:
        sym = str(inst.get("symbol", "")).upper()
        candles = inst.get("candles") or []
        rets = compute_returns(candles)
        if len(rets) < 4:
            continue
        symbols.append(sym)
        returns_map[sym] = rets
        mean = sum(rets) / len(rets)
        var = sum((r - mean) ** 2 for r in rets) / max(1, len(rets) - 1)
        bar_std = math.sqrt(var)
        # Scale 5m bar volatility to intraday 72-bar session proxy
        session_vol_pct = bar_std * math.sqrt(72) * 100.0
        vol_rows.append({
            "symbol": sym,
            "sector": inst.get("sector", "NSE"),
            "session_vol_pct": round(session_vol_pct, 2),
            "bar_std_bps": round(bar_std * 10000.0, 1),
            "sample_bars": len(rets),
        })

    # Correlation matrix
    matrix: List[Dict[str, Any]] = []
    high_pairs: List[Dict[str, Any]] = []
    for i, s1 in enumerate(symbols):
        row: Dict[str, Any] = {"symbol": s1, "values": {}}
        for j, s2 in enumerate(symbols):
            corr = 1.0 if i == j else round(pearson(returns_map[s1], returns_map[s2]), 2)
            row["values"][s2] = corr
            if j > i and abs(corr) >= 0.65:
                high_pairs.append({"a": s1, "b": s2, "corr": corr})
        matrix.append(row)
    high_pairs.sort(key=lambda p: abs(p["corr"]), reverse=True)

    # Parametric intraday VaR (95% & 99%) across currently open positions
    total_notional = 0.0
    total_margin = 0.0
    weighted_var_sq = 0.0
    for p in positions:
        sym = str(p.get("symbol", "")).upper()
        notional = abs(float(p.get("entry_price", 0)) * float(p.get("qty", 0)))
        lev = max(1.0, float(p.get("leverage", leverage)))
        total_notional += notional
        total_margin += notional / lev
        rets = returns_map.get(sym) or []
        if len(rets) >= 4:
            mean = sum(rets) / len(rets)
            std = math.sqrt(sum((r - mean) ** 2 for r in rets) / max(1, len(rets) - 1))
            weighted_var_sq += (notional * std * math.sqrt(12)) ** 2  # ~1 hour forward intraday VaR

    port_std_1h = math.sqrt(weighted_var_sq)
    var_95 = round(port_std_1h * 1.645, 2)
    var_99 = round(port_std_1h * 2.326, 2)

    vol_rows.sort(key=lambda x: x["session_vol_pct"], reverse=True)

    print(json.dumps({
        "symbols": symbols,
        "correlation_matrix": matrix,
        "high_correlation_pairs": high_pairs[:10],
        "volatility_ranking": vol_rows,
        "portfolio_var": {
            "total_notional": round(total_notional, 2),
            "total_margin": round(total_margin, 2),
            "var_95_1h": var_95,
            "var_99_1h": var_99,
        },
    }))


if __name__ == "__main__":
    main()
