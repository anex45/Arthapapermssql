"""AST-sandboxed runner for user-defined Python NSE intraday strategies."""

from __future__ import annotations
import ast
import collections
import datetime
import functools
import itertools
import json
import math
import statistics
import sys
import typing
from typing import Any, Dict, List

import common
from common import (
    adx,
    atr,
    classify_regime,
    compute_nse_intraday_charges,
    ema,
    rsi,
    vwap,
)

ALLOWED_MODULES = {
    "math": math,
    "statistics": statistics,
    "collections": collections,
    "datetime": datetime,
    "itertools": itertools,
    "functools": functools,
    "typing": typing,
    "common": common,
}

FORBIDDEN_NAMES = {
    "open",
    "exec",
    "eval",
    "compile",
    "__import__",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
    "dir",
    "input",
    "breakpoint",
    "help",
    "exit",
    "quit",
    "memoryview",
    "object",
    "type",
    "super",
    "classmethod",
    "staticmethod",
    "property",
}

MAX_CODE_BYTES = 32768
MAX_LOG_CHARS = 2500


class SafetyVisitor(ast.NodeVisitor):
    """Static AST allowlist validator for custom user strategy scripts."""

    def __init__(self) -> None:
        self.errors: List[str] = []

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            root = alias.name.split(".")[0]
            if root not in ALLOWED_MODULES:
                self.errors.append(
                    f"Line {node.lineno}: Module '{alias.name}' is not allowed in the strategy sandbox. "
                    f"Allowed modules: {', '.join(sorted(ALLOWED_MODULES.keys()))}."
                )
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.level and node.level > 0:
            self.errors.append(f"Line {node.lineno}: Relative imports are not allowed.")
            return
        mod = (node.module or "").split(".")[0]
        if mod not in ALLOWED_MODULES:
            self.errors.append(
                f"Line {node.lineno}: Module '{node.module}' is not allowed in the strategy sandbox. "
                f"Allowed modules: {', '.join(sorted(ALLOWED_MODULES.keys()))}."
            )
        for alias in node.names:
            if alias.name == "*":
                self.errors.append(f"Line {node.lineno}: Wildcard 'import *' is not allowed.")
            elif alias.name.startswith("_"):
                self.errors.append(f"Line {node.lineno}: Importing private symbol '{alias.name}' is not allowed.")
        self.generic_visit(node)

    def visit_Attribute(self, node: ast.Attribute) -> None:
        if node.attr.startswith("_"):
            self.errors.append(f"Line {node.lineno}: Access to private/dunder attribute '_{node.attr[1:]}' is blocked.")
        self.generic_visit(node)

    def visit_Name(self, node: ast.Name) -> None:
        if node.id in FORBIDDEN_NAMES or node.id.startswith("__"):
            self.errors.append(f"Line {node.lineno}: Builtin/identifier '{node.id}' is blocked in the strategy sandbox.")
        self.generic_visit(node)


def validate_ast(code: str) -> List[str]:
    if not isinstance(code, str) or not code.strip():
        return ["Strategy code cannot be empty."]
    if len(code.encode("utf-8")) > MAX_CODE_BYTES:
        return [f"Strategy code exceeds {MAX_CODE_BYTES} byte limit."]
    try:
        tree = ast.parse(code, mode="exec")
    except SyntaxError as exc:
        return [f"SyntaxError on line {exc.lineno}: {exc.msg}"]
    visitor = SafetyVisitor()
    visitor.visit(tree)
    return visitor.errors


def build_sandbox_globals(stdout_buf: List[str]) -> Dict[str, Any]:
    def safe_import(name: str, globals_dict: Any = None, locals_dict: Any = None, fromlist: Any = (), level: int = 0) -> Any:
        if level != 0:
            raise ImportError("Relative imports are not allowed")
        root = name.split(".")[0]
        if root not in ALLOWED_MODULES:
            raise ImportError(f"Module '{name}' is blocked in strategy sandbox")
        return ALLOWED_MODULES[root]

    def safe_print(*args: Any, **kwargs: Any) -> None:
        sep = str(kwargs.get("sep", " "))
        line = sep.join(str(a) for a in args)
        current_len = sum(len(s) for s in stdout_buf)
        if current_len < MAX_LOG_CHARS:
            stdout_buf.append(line[: MAX_LOG_CHARS - current_len])

    safe_builtins = {
        "abs": abs,
        "all": all,
        "any": any,
        "bool": bool,
        "dict": dict,
        "enumerate": enumerate,
        "filter": filter,
        "float": float,
        "int": int,
        "isinstance": isinstance,
        "len": len,
        "list": list,
        "map": map,
        "max": max,
        "min": min,
        "pow": pow,
        "print": safe_print,
        "range": range,
        "reversed": reversed,
        "round": round,
        "set": set,
        "slice": slice,
        "sorted": sorted,
        "str": str,
        "sum": sum,
        "tuple": tuple,
        "zip": zip,
        "True": True,
        "False": False,
        "None": None,
        "ValueError": ValueError,
        "TypeError": TypeError,
        "KeyError": KeyError,
        "IndexError": IndexError,
        "ZeroDivisionError": ZeroDivisionError,
        "__import__": safe_import,
    }

    return {
        "__builtins__": safe_builtins,
        "math": math,
        "statistics": statistics,
        "common": common,
        "ema": ema,
        "rsi": rsi,
        "vwap": vwap,
        "atr": atr,
        "adx": adx,
        "classify_regime": classify_regime,
    }


def compile_user_strategy(code: str) -> tuple[Dict[str, Any], List[str], List[str]]:
    errors = validate_ast(code)
    stdout_buf: List[str] = []
    if errors:
        return {}, errors, stdout_buf

    ns = build_sandbox_globals(stdout_buf)
    try:
        compiled = compile(ast.parse(code, mode="exec"), "<custom_strategy>", "exec")
        exec(compiled, ns, ns)
    except Exception as exc:
        return {}, [f"Initialization error ({type(exc).__name__}): {exc}"], stdout_buf

    eval_fn = ns.get("evaluate")
    if not callable(eval_fn):
        return {}, ["Strategy must define a callable function: def evaluate(candles, params):"], stdout_buf
    return ns, [], stdout_buf


def simulate_signals(
    candles: List[Dict[str, Any]],
    symbol: str,
    eval_fn: Any,
    params: Dict[str, Any],
) -> Dict[str, Any]:
    capital = max(500.0, float(params.get("capital", 10000.0)))
    leverage = max(1.0, min(5.0, float(params.get("leverage", 5.0))))
    slippage_bps = max(0.0, float(params.get("slippage_bps", 5.0)))
    sl_atr_mult = max(0.3, float(params.get("sl_atr_mult", 1.2)))
    tp_atr_mult = max(0.4, float(params.get("tp_atr_mult", 1.9)))
    trailing_enabled = bool(params.get("trailing_enabled", True))

    if len(candles) < 16:
        raise ValueError("Need at least 16 candles to backtest a strategy.")

    a_arr = atr(candles, 14)

    # Probe whether evaluate(candles, params) returns a list of bar signals or a per-bar dict decision
    bar_signals: Dict[int, Dict[str, Any]] = {}
    recorded_signals: List[Dict[str, Any]] = []

    probe = eval_fn([dict(c) for c in candles[:16]], dict(params))
    if isinstance(probe, list):
        full_out = eval_fn([dict(c) for c in candles], dict(params))
        if not isinstance(full_out, list):
            raise ValueError("Vectorized evaluate() must consistently return a list of signal dicts.")
        for item in full_out:
            if not isinstance(item, dict):
                continue
            idx = int(item.get("index", -1))
            act = str(item.get("action", "WAIT")).upper()
            if 5 <= idx < len(candles) - 1 and act in ("BUY", "SHORT"):
                sig = {
                    "index": idx,
                    "time": str(candles[idx].get("time", f"bar-{idx}")),
                    "price": float(candles[idx]["close"]),
                    "action": act,
                    "sl": item.get("sl"),
                    "tp": item.get("tp"),
                    "reason": str(item.get("reason", "Custom Python signal"))[:140],
                }
                bar_signals[idx] = sig
                recorded_signals.append(sig)
    elif isinstance(probe, dict):
        for i in range(15, len(candles) - 1):
            window = [dict(c) for c in candles[: i + 1]]
            out = eval_fn(window, dict(params))
            if not isinstance(out, dict):
                continue
            act = str(out.get("action", "WAIT")).upper()
            if act in ("BUY", "SHORT"):
                sig = {
                    "index": i,
                    "time": str(candles[i].get("time", f"bar-{i}")),
                    "price": float(candles[i]["close"]),
                    "action": act,
                    "sl": out.get("sl"),
                    "tp": out.get("tp"),
                    "reason": str(out.get("reason", "Custom Python signal"))[:140],
                }
                bar_signals[i] = sig
                recorded_signals.append(sig)
    else:
        raise ValueError(
            "evaluate(candles, params) must return a dict like {'action': 'BUY'|'SHORT'|'WAIT', 'reason': '...'} or a list of signal dicts."
        )

    trades: List[Dict[str, Any]] = []
    equity = capital
    peak = capital
    max_dd = 0.0
    equity_curve: List[Dict[str, Any]] = [
        {"index": 0, "time": str(candles[0].get("time", "09:15")), "equity": round(equity, 2)}
    ]

    position: Dict[str, Any] | None = None
    last_exit_idx = -2

    for i in range(15, len(candles)):
        c = candles[i]
        t_str = str(c.get("time", f"bar-{i}"))
        h = float(c["high"])
        l = float(c["low"])
        cl = float(c["close"])
        a_val = max(a_arr[i], cl * 0.0025)

        if position is not None:
            is_buy = position["direction"] == "BUY"
            fav = (h - position["entry"]) * position["qty"] if is_buy else (position["entry"] - l) * position["qty"]
            adv = (l - position["entry"]) * position["qty"] if is_buy else (position["entry"] - h) * position["qty"]
            position["mfe"] = max(position["mfe"], fav)
            position["mae"] = min(position["mae"], adv)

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
                max_dd = max(max_dd, peak - equity)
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
                        "reason": position["reason"],
                    }
                )
                equity_curve.append({"index": len(trades), "time": t_str, "equity": round(equity, 2)})
                position = None
                last_exit_idx = i
            continue

        if i - last_exit_idx < 2 or i >= len(candles) - 2:
            continue

        sig = bar_signals.get(i)
        if not sig:
            continue

        direction = sig["action"]
        buying_power = capital * leverage
        qty = max(1, math.floor(buying_power / cl))
        stop_dist = max(a_val * sl_atr_mult, cl * 0.0022)
        tp_dist = max(a_val * tp_atr_mult, stop_dist * 1.25)

        if direction == "BUY":
            sl_p = float(sig["sl"]) if isinstance(sig.get("sl"), (int, float)) and float(sig["sl"]) < cl else cl - stop_dist
            tp_p = float(sig["tp"]) if isinstance(sig.get("tp"), (int, float)) and float(sig["tp"]) > cl else cl + tp_dist
            eff_risk = max(0.05, cl - sl_p)
        else:
            sl_p = float(sig["sl"]) if isinstance(sig.get("sl"), (int, float)) and float(sig["sl"]) > cl else cl + stop_dist
            tp_p = float(sig["tp"]) if isinstance(sig.get("tp"), (int, float)) and float(sig["tp"]) < cl else cl - tp_dist
            eff_risk = max(0.05, sl_p - cl)

        est_ch = compute_nse_intraday_charges(cl, cl + eff_risk, qty, direction, slippage_bps)
        position = {
            "direction": direction,
            "entry_time": t_str,
            "entry": cl,
            "qty": qty,
            "sl": sl_p,
            "initial_sl": sl_p,
            "tp": tp_p,
            "risk_dist": eff_risk,
            "breakeven_pts": est_ch["breakeven_points"],
            "mfe": 0.0,
            "mae": 0.0,
            "reason": sig["reason"],
        }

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

    return {
        "trades": trades,
        "signals": recorded_signals[:120],
        "signal_count": len(recorded_signals),
        "equity_curve": equity_curve,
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
            "max_drawdown": round(max_dd, 2),
            "return_pct": round((total_net / capital) * 100.0, 2) if capital > 0 else 0.0,
        },
    }


def evaluate_latest_instruments(
    instruments: List[Dict[str, Any]],
    eval_fn: Any,
    params: Dict[str, Any],
) -> List[Dict[str, Any]]:
    capital = max(500.0, float(params.get("capital", 10000.0)))
    leverage = max(1.0, min(5.0, float(params.get("leverage", 5.0))))
    slippage_bps = max(0.0, float(params.get("slippage_bps", 5.0)))
    sl_atr_mult = max(0.3, float(params.get("sl_atr_mult", 1.2)))
    tp_atr_mult = max(0.4, float(params.get("tp_atr_mult", 1.9)))
    results: List[Dict[str, Any]] = []

    for inst in instruments:
        candles = inst.get("candles") or []
        symbol = str(inst.get("symbol", "")).upper()
        if not symbol or len(candles) < 6:
            continue
        raw = eval_fn([dict(c) for c in candles], dict(params))
        chosen: Dict[str, Any] | None = None
        if isinstance(raw, dict):
            chosen = raw
        elif isinstance(raw, list) and raw:
            last_idx = len(candles) - 1
            matching = [x for x in raw if isinstance(x, dict) and int(x.get("index", -1)) == last_idx]
            if matching:
                chosen = matching[-1]
        if not chosen:
            continue
        action = str(chosen.get("action", "WAIT")).upper()
        if action not in ("BUY", "SHORT"):
            continue

        cl = float(candles[-1]["close"])
        a_arr = atr(candles, 14)
        a_val = max(a_arr[-1] if a_arr else cl * 0.004, cl * 0.0025)
        qty = max(1, math.floor((capital * leverage) / max(cl, 0.05)))
        stop_dist = max(a_val * sl_atr_mult, cl * 0.0022)
        tp_dist = max(a_val * tp_atr_mult, stop_dist * 1.25)

        if action == "BUY":
            sl_p = float(chosen["sl"]) if isinstance(chosen.get("sl"), (int, float)) and float(chosen["sl"]) < cl else cl - stop_dist
            tp_p = float(chosen["tp"]) if isinstance(chosen.get("tp"), (int, float)) and float(chosen["tp"]) > cl else cl + tp_dist
            eff_risk = max(0.05, cl - sl_p)
            tr_p = cl + (tp_p - cl) * 0.55
        else:
            sl_p = float(chosen["sl"]) if isinstance(chosen.get("sl"), (int, float)) and float(chosen["sl"]) > cl else cl + stop_dist
            tp_p = float(chosen["tp"]) if isinstance(chosen.get("tp"), (int, float)) and float(chosen["tp"]) < cl else cl - tp_dist
            eff_risk = max(0.05, sl_p - cl)
            tr_p = cl - (cl - tp_p) * 0.55

        est_ch = compute_nse_intraday_charges(cl, tp_p, qty, action, slippage_bps)
        results.append(
            {
                "symbol": symbol,
                "direction": action,
                "entry_price": round(cl, 2),
                "qty": int(qty),
                "stop_loss": round(sl_p, 2),
                "target_price": round(tp_p, 2),
                "trailing_trigger": round(tr_p, 2),
                "est_net_profit": est_ch["net_pnl"],
                "reason": str(chosen.get("reason", "Custom Python strategy signal"))[:180],
            }
        )
    return results


def main() -> None:
    payload = json.load(sys.stdin)
    mode = str(payload.get("mode", "validate"))
    code = str(payload.get("code", ""))

    ns, errors, stdout_buf = compile_user_strategy(code)
    if errors:
        print(json.dumps({"valid": False, "errors": errors, "stdout": "\n".join(stdout_buf)}))
        return

    if mode == "validate":
        print(json.dumps({"valid": True, "errors": [], "stdout": "\n".join(stdout_buf)}))
        return

    if mode == "evaluate_latest":
        instruments = payload.get("instruments") or []
        params = payload.get("params") or {}
        try:
            signals = evaluate_latest_instruments(instruments, ns["evaluate"], params)
            print(
                json.dumps(
                    {
                        "valid": True,
                        "errors": [],
                        "signals": signals,
                        "stdout": "\n".join(stdout_buf),
                    }
                )
            )
        except Exception as exc:
            print(
                json.dumps(
                    {
                        "valid": False,
                        "errors": [f"Runtime error ({type(exc).__name__}): {exc}"],
                        "signals": [],
                        "stdout": "\n".join(stdout_buf),
                    }
                )
            )
        return

    candles = payload.get("candles") or []
    symbol = str(payload.get("symbol", "RELIANCE")).upper()
    params = payload.get("params") or {}

    try:
        result = simulate_signals(candles, symbol, ns["evaluate"], params)
        print(
            json.dumps(
                {
                    "valid": True,
                    "errors": [],
                    "symbol": symbol,
                    "stdout": "\n".join(stdout_buf),
                    **result,
                }
            )
        )
    except Exception as exc:
        print(
            json.dumps(
                {
                    "valid": False,
                    "errors": [f"Runtime error ({type(exc).__name__}): {exc}"],
                    "stdout": "\n".join(stdout_buf),
                }
            )
        )


if __name__ == "__main__":
    main()
