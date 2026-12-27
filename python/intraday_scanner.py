"""Multi-strategy NSE intraday scanner using 6 combined technical signals."""

from __future__ import annotations
import json
import sys
from typing import Any, Dict, List

from common import analyze_symbol


def main() -> None:
    payload = json.load(sys.stdin)
    weights = payload.get("strategy_weights") or {}
    instruments: List[Dict[str, Any]] = payload.get("instruments", [])

    results: List[Dict[str, Any]] = []
    for inst in instruments:
        candles = inst.get("candles") or []
        if len(candles) < 6:
            continue
        item = analyze_symbol(
            symbol=inst["symbol"],
            name=inst.get("name", inst["symbol"]),
            sector=inst.get("sector", "NSE"),
            candles=candles,
            weights=weights,
        )
        if item:
            results.append(item)

    results.sort(key=lambda r: (1 if r["action"] != "WAIT" else 0, r["confidence"], abs(r["score"])), reverse=True)

    bull = sum(1 for r in results if r["regime"] == "TRENDING_BULL")
    bear = sum(1 for r in results if r["regime"] == "TRENDING_BEAR")
    chop = sum(1 for r in results if r["regime"] == "CHOPPY")
    if bull > bear and bull >= chop:
        overall = "TRENDING_BULL"
    elif bear > bull and bear >= chop:
        overall = "TRENDING_BEAR"
    else:
        overall = "CHOPPY"

    print(
        json.dumps(
            {
                "overall_regime": overall,
                "regime_counts": {"bull": bull, "bear": bear, "choppy": chop},
                "stocks": results,
            }
        )
    )


if __name__ == "__main__":
    main()
