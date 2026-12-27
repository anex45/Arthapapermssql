import fs from 'fs';
import path from 'path';
import { tradingDal } from '../dal/trading.dal.ts';
import {
  NSE_UNIVERSE,
  findInstrument,
  generateMultiDayCandles,
  resolveMarketWindow,
  type Candle,
  type MarketWindowInput,
  type ReplayScenario,
} from '../instruments.ts';
import {
  broadcast,
  getFullCandles,
  getReplayState,
  getReplayWindow,
  getTodayNetStats,
  getVisibleCandles,
  getVisibleCandlesMap,
  openPaperPosition,
  runAutoTraderStep,
} from '../paperEngine.ts';
import { runPythonJson } from '../pythonRunner.ts';
import { sendTelegramAlert } from '../telegramService.ts';
import {
  fetchUpstoxHistorical5mCandles,
  fetchUpstoxTradingDates,
  hasActiveUpstoxToken,
} from '../upstoxService.ts';
import { RiskTier, TradeDirection, TradeMode } from '../../shared/enums.ts';

const BUILTIN_PYTHON_SCRIPTS: Array<{
  filename: string;
  title: string;
  category: string;
  description: string;
}> = [
  {
    filename: 'common.py',
    title: 'Indicators & NSE MIS Fee Engine',
    category: 'Core Math',
    description: 'EMA, RSI, VWAP, ATR, ADX regime classifier, reverse-target solver, and statutory NSE intraday charge calculations.',
  },
  {
    filename: 'intraday_scanner.py',
    title: '6-Strategy Confluence Scanner',
    category: 'Scanner',
    description: 'Scores all tracked NSE symbols across VWAP, ORB, EMA 9/21, RSI, RVOL, and Mean Reversion.',
  },
  {
    filename: 'backtest_engine.py',
    title: 'Bar-by-Bar Intraday Backtester',
    category: 'Backtest',
    description: 'Simulates intraday trades with trailing stop-loss, breakeven lock, 3:15 PM MIS square-off, and time-of-day heatmap.',
  },
  {
    filename: 'custom_runner.py',
    title: 'AST-Sandboxed Custom Strategy Runner',
    category: 'Sandbox',
    description: 'Validates custom user Python code with AST allowlisting and simulates signals with exact NSE MIS fees.',
  },
  {
    filename: 'goal_planner.py',
    title: 'Daily Net Profit Goal Planner',
    category: 'Planner',
    description: 'Builds Conservative, Balanced, and Aggressive trade legs solved for net-of-charges INR profit.',
  },
  {
    filename: 'optimizer_montecarlo.py',
    title: 'Grid Optimizer & Monte Carlo Stress',
    category: 'Optimization',
    description: 'Sweeps indicator parameters and runs Monte Carlo trade-sequence resampling for drawdown bounds.',
  },
  {
    filename: 'strategy_arena.py',
    title: 'Strategy Comparison Arena',
    category: 'Comparison',
    description: 'Benchmarks individual single-factor strategies head-to-head against combined confluence.',
  },
  {
    filename: 'portfolio_analytics.py',
    title: 'Portfolio Correlation & VaR',
    category: 'Risk',
    description: 'Computes pairwise symbol return correlation matrix, sector exposure, and parametric intraday VaR.',
  },
];

const STARTER_PYTHON_STRATEGY = `"""Custom NSE Intraday Strategy Template
Write a function: def evaluate(candles, params) -> dict
Available helpers: ema(values, period), rsi(closes, period), vwap(candles), atr(candles, period), adx(candles, period), classify_regime(candles)
Return {"action": "BUY" | "SHORT" | "WAIT", "reason": "short explanation"} (optional "sl", "tp").
"""
from common import ema, rsi, vwap


def evaluate(candles, params):
    closes = [float(c["close"]) for c in candles]
    last_close = closes[-1]

    e_fast = ema(closes, int(params.get("ema_fast", 9)))[-1]
    e_slow = ema(closes, int(params.get("ema_slow", 21)))[-1]
    vw = vwap(candles)[-1]
    r = rsi(closes, 14)[-1]

    if e_fast > e_slow and last_close > vw and 52 <= r <= 72:
        return {
            "action": "BUY",
            "reason": f"EMA9 {e_fast:.2f} > EMA21 {e_slow:.2f}, above VWAP {vw:.2f}, RSI {r:.1f}",
        }

    if e_fast < e_slow and last_close < vw and 28 <= r <= 48:
        return {
            "action": "SHORT",
            "reason": f"EMA9 {e_fast:.2f} < EMA21 {e_slow:.2f}, below VWAP {vw:.2f}, RSI {r:.1f}",
        }

    return {"action": "WAIT", "reason": "Awaiting EMA + VWAP alignment"}
`;

function serializeCustomStrategy(row: NonNullable<Awaited<ReturnType<typeof tradingDal.findCustomStrategy>>>) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    symbol_default: row.symbolDefault,
    code: row.code,
    is_active: row.isActive,
    last_result: row.lastResultJson ?? null,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

async function resolveSimulationCandles(
  symbolRaw: string,
  opts: {
    scenario?: ReplayScenario;
    market_days?: unknown;
    start_date?: unknown;
    end_date?: unknown;
  }
): Promise<{
  symbol: string;
  candles: Candle[];
  market_window: {
    start_date: string;
    end_date: string;
    market_days: number;
    dates: string[];
    label: string;
    scenario: ReplayScenario;
    data_source: 'replay_snapshot' | 'upstox_live';
    calendar_source: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback';
    bars: number;
  };
}> {
  const inst = findInstrument(symbolRaw || 'RELIANCE') || NSE_UNIVERSE[0];
  const replay = getReplayState();
  const activeWin = getReplayWindow();
  const hasWindowOverride =
    (opts.market_days !== undefined && opts.market_days !== null && opts.market_days !== '') ||
    Boolean(opts.start_date) ||
    Boolean(opts.end_date);
  const scenario: ReplayScenario = opts.scenario || replay.scenario;

  const winInput: MarketWindowInput = {
    market_days: opts.market_days,
    start_date: opts.start_date,
    end_date: opts.end_date,
    fallback_days: activeWin.market_days,
    fallback_end_date: activeWin.end_date,
  };
  const resolved = await fetchUpstoxTradingDates(winInput);
  let win = resolved.window;
  let calendarSource = resolved.calendar_source;

  if (hasActiveUpstoxToken()) {
    const upstoxCandles = await fetchUpstoxHistorical5mCandles(
      inst.instrument_key,
      win.start_date,
      win.end_date
    );
    if (upstoxCandles && upstoxCandles.length >= 10) {
      const actualDates = Array.from(
        new Set(upstoxCandles.map((c) => c.date).filter(Boolean) as string[])
      ).sort();
      if (actualDates.length > 0) {
        win = resolveMarketWindow({ resolved_dates: actualDates });
      }
      return {
        symbol: inst.symbol,
        candles: upstoxCandles,
        market_window: {
          start_date: win.start_date,
          end_date: win.end_date,
          market_days: win.market_days,
          dates: win.dates,
          label: win.label,
          scenario,
          data_source: 'upstox_live',
          calendar_source: 'upstox_historical',
          bars: upstoxCandles.length,
        },
      };
    }
  }

  if (!opts.scenario && !hasWindowOverride && replay.data_source === 'upstox_live') {
    const liveCandles = getFullCandles(inst.symbol);
    return {
      symbol: inst.symbol,
      candles: liveCandles,
      market_window: {
        start_date: replay.start_date,
        end_date: replay.end_date,
        market_days: replay.market_days,
        dates: replay.dates,
        label: replay.window_label,
        scenario,
        data_source: 'upstox_live',
        calendar_source: replay.calendar_source || calendarSource,
        bars: liveCandles.length,
      },
    };
  }

  const candles = generateMultiDayCandles(inst, scenario, win);
  return {
    symbol: inst.symbol,
    candles,
    market_window: {
      start_date: win.start_date,
      end_date: win.end_date,
      market_days: win.market_days,
      dates: win.dates,
      label: win.label,
      scenario,
      data_source: 'replay_snapshot',
      calendar_source: calendarSource,
      bars: candles.length,
    },
  };
}

export class StrategyBll {
  getCandles(symbolRaw: string, full: boolean) {
    const symbol = (symbolRaw || 'RELIANCE').toUpperCase();
    const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
    const replay = getReplayState();
    const candles = full ? getFullCandles(inst.symbol) : getVisibleCandles(inst.symbol);
    return {
      symbol: inst.symbol,
      name: inst.name,
      sector: inst.sector,
      instrument_key: inst.instrument_key,
      replay,
      market_window: {
        start_date: replay.start_date,
        end_date: replay.end_date,
        market_days: replay.market_days,
        dates: replay.dates,
        label: replay.window_label,
        scenario: replay.scenario,
        data_source: replay.data_source,
        bars: candles.length,
      },
      candles,
    };
  }

  async runScanner(userId: number) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    const result = await runPythonJson<Record<string, unknown>>('intraday_scanner.py', {
      strategy_weights: cfg.strategy_weights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    });
    return { ...result, replay: getReplayState() };
  }

  async generateGoalPlan(userId: number, b: Record<string, unknown>) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const dailyProfitTarget = Math.max(1, Number(b.daily_profit_target ?? cfg.daily_profit_goal ?? 100));
    const riskTier = String(b.risk_tier ?? cfg.risk_tier ?? RiskTier.BALANCED).toLowerCase();
    const leverage = Math.max(1, Math.min(5, Number(b.leverage ?? cfg.leverage ?? 5)));
    const capitalLimit = b.capital_limit ? Number(b.capital_limit) : null;
    const slippageBps = Math.max(0, Math.min(50, Number(b.slippage_bps ?? cfg.paper_slippage_bps ?? 5)));
    const strategyWeights = b.strategy_weights || cfg.strategy_weights;
    const preferredSymbols = Array.isArray(b.preferred_symbols)
      ? b.preferred_symbols.map((s: unknown) => String(s).toUpperCase()).filter(Boolean)
      : [];
    const plannerMode = String(b.planner_mode || 'goal_to_capital');

    const visible = getVisibleCandlesMap();
    const result = await runPythonJson<Record<string, unknown>>('goal_planner.py', {
      daily_profit_target: dailyProfitTarget,
      risk_tier: riskTier,
      leverage,
      capital_limit: capitalLimit,
      slippage_bps: slippageBps,
      max_open_positions: Number(cfg.max_open_positions || 3),
      strategy_weights: strategyWeights,
      preferred_symbols: preferredSymbols,
      planner_mode: plannerMode,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    });

    const scopeText = preferredSymbols.length ? `preferred: ${preferredSymbols.join(', ')}` : 'auto-picked NSE universe';
    await tradingDal.insertDecision(
      'PLAN_GENERATED',
      preferredSymbols.length === 1 ? preferredSymbols[0] : '',
      null,
      `Generated multi-strategy plans (${plannerMode}) for ₹${dailyProfitTarget} daily net goal (${riskTier} risk, ${leverage}x MIS, ${scopeText}).`,
      getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
      userId
    );
    return { ...result, preferred_symbols: preferredSymbols, planner_mode: plannerMode, replay: getReplayState() };
  }

  async activateGoalPlan(userId: number, b: Record<string, unknown>) {
    const plan = b.plan as { tier?: string; title?: string; goal_target_net?: number; legs?: Array<Record<string, unknown>> } | undefined;
    const armAuto = Boolean(b.arm_auto);
    const executeNow = Boolean(b.execute_now);
    const dailyGoal = Number(b.daily_profit_target || plan?.goal_target_net || 100);
    const riskTier = String(b.risk_tier || RiskTier.BALANCED);
    const leverage = Math.max(1, Math.min(5, Number(b.leverage || 5)));

    await tradingDal.updateRiskConfigFields(userId, {
      dailyProfitGoal: dailyGoal,
      netTargetPerTrade: dailyGoal,
      riskTier,
      leverage,
      dailyGoalLocked: false,
      autoTraderActive: armAuto,
      activePlanJson: JSON.stringify(plan || {}),
    });

    const executed: unknown[] = [];
    if (executeNow && Array.isArray(plan?.legs)) {
      for (const leg of plan.legs) {
        try {
          const dir = String(leg.direction) === TradeDirection.SHORT ? TradeDirection.SHORT : TradeDirection.BUY;
          const pos = await openPaperPosition({
            userId,
            symbol: String(leg.symbol),
            direction: dir,
            qty: Number(leg.qty),
            leverage: Number(leg.leverage || leverage),
            stop_loss: Number(leg.stop_loss),
            target_price: Number(leg.target_price),
            trailing_trigger: Number(leg.trailing_trigger),
            strategy_tag: `${plan.tier} Goal Plan`,
            rationale: Array.isArray(leg.strategy_reasons) ? leg.strategy_reasons.join(' ') : String(plan.title || ''),
          });
          executed.push(pos);
        } catch (err) {
          await tradingDal.insertDecision(
            'SKIP',
            String(leg.symbol),
            Number(leg.entry_price || 0),
            (err as Error).message,
            getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
            userId
          );
        }
      }
    }

    if (armAuto) {
      await tradingDal.insertDecision(
        'AUTO_ARMED',
        '',
        null,
        `Goal Auto-Trader ARMED for ₹${dailyGoal} net daily target (${riskTier} risk).`,
        getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
        userId
      );
      void sendTelegramAlert(
        `ArthaPaper Auto-Trader ARMED · Goal: ₹${dailyGoal} net/day · Risk: ${riskTier} · PAPER_TRADING_ONLY=true`,
        'AUTO_ARMED'
      );
      if (!executeNow) {
        await runAutoTraderStep(userId);
      }
    }

    const updatedCfg = await tradingDal.getRiskConfig(userId);
    broadcast('config_updated', updatedCfg);
    return { config: updatedCfg, executed, stats: await getTodayNetStats(userId) };
  }

  async runBacktest(
    userId: number,
    symbolRaw: string,
    scenario: ReplayScenario | undefined,
    params: Record<string, unknown>,
    windowInput?: { market_days?: unknown; start_date?: unknown; end_date?: unknown }
  ) {
    const sim = await resolveSimulationCandles(symbolRaw, {
      scenario,
      market_days: windowInput?.market_days ?? params.market_days,
      start_date: windowInput?.start_date ?? params.start_date,
      end_date: windowInput?.end_date ?? params.end_date,
    });
    const result = await runPythonJson<Record<string, unknown>>('backtest_engine.py', {
      symbol: sim.symbol,
      candles: sim.candles,
      params,
    });
    await tradingDal.insertStrategyRun(
      userId,
      'backtest',
      sim.symbol,
      { ...params, market_window: sim.market_window },
      ((result.metrics || {}) as Record<string, unknown>)
    );
    return { symbol: sim.symbol, market_window: sim.market_window, ...result };
  }

  async runOptimize(userId: number, b: Record<string, unknown>) {
    const sim = await resolveSimulationCandles(String(b.symbol || 'RELIANCE'), {
      scenario: b.scenario as ReplayScenario | undefined,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date,
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const result = await runPythonJson<Record<string, unknown>>('optimizer_montecarlo.py', {
      mode: b.mode || 'optimize',
      symbol: sim.symbol,
      candles: sim.candles,
      capital: Number(b.capital || cfg.capital_per_stock || 10000),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      daily_goal: Number(b.daily_goal || cfg.daily_profit_goal || 100),
      iterations: Number(b.iterations || 500),
      params: b.params || {},
    });
    await tradingDal.insertStrategyRun(
      userId,
      String(b.mode || 'optimize'),
      sim.symbol,
      { capital: b.capital, leverage: b.leverage, iterations: b.iterations, market_window: sim.market_window },
      (((result.monte_carlo as { summary?: unknown } | undefined)?.summary || result.summary || {}) as Record<string, unknown>)
    );
    return { ...result, market_window: sim.market_window };
  }

  async listStrategyRuns(userId: number) {
    return { runs: await tradingDal.listStrategyRuns(userId, 20) };
  }

  getBuiltinPythonScripts() {
    const pyDir = path.resolve(process.cwd(), 'python');
    const scripts = BUILTIN_PYTHON_SCRIPTS.map((meta) => {
      const fullPath = path.resolve(pyDir, meta.filename);
      if (!fullPath.startsWith(pyDir + path.sep) || !fs.existsSync(fullPath)) {
        return { ...meta, code: '# Script not found', lines: 0, readonly: true };
      }
      const code = fs.readFileSync(fullPath, 'utf8');
      return {
        ...meta,
        code,
        lines: code.split('\n').length,
        readonly: true,
      };
    });
    return { scripts };
  }

  async listCustomStrategies(userId: number) {
    const rows = await tradingDal.listCustomStrategies(userId);
    return {
      strategies: rows.map(serializeCustomStrategy),
      starter_template: STARTER_PYTHON_STRATEGY,
    };
  }

  async previewCustomStrategy(userId: number, b: Record<string, unknown>) {
    const code = String(b.code || '');
    const symbol = String(b.symbol || 'RELIANCE').toUpperCase();
    if (!findInstrument(symbol)) {
      throw new Error(`Unknown symbol: ${symbol}`);
    }
    const sim = await resolveSimulationCandles(symbol, {
      scenario: b.scenario as ReplayScenario | undefined,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date,
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const params = {
      capital: Number(b.capital || cfg.capital_per_stock || 10000),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      sl_atr_mult: Number(b.sl_atr_mult || 1.2),
      tp_atr_mult: Number(b.tp_atr_mult || 1.9),
      trailing_enabled: b.trailing_enabled !== false,
    };
    const result = await runPythonJson<Record<string, unknown>>(
      'custom_runner.py',
      { mode: 'run', code, symbol: sim.symbol, candles: sim.candles, params },
      12000
    );
    return { ...result, market_window: sim.market_window };
  }

  async createCustomStrategy(userId: number, b: Record<string, unknown>) {
    const name = String(b.name || '').trim().slice(0, 80);
    const description = String(b.description || '').trim().slice(0, 300);
    const symbolDefault = String(b.symbol_default || 'RELIANCE').trim().toUpperCase();
    const code = String(b.code || '');
    if (!name) return { status: 400 as const, body: { error: 'Strategy name is required.' } };
    if (!findInstrument(symbolDefault)) return { status: 400 as const, body: { error: `Unknown default symbol: ${symbolDefault}` } };

    const validation = await runPythonJson<{ valid: boolean; errors: string[] }>(
      'custom_runner.py',
      { mode: 'validate', code },
      8000
    );
    if (!validation.valid) {
      return {
        status: 400 as const,
        body: { error: validation.errors?.[0] || 'Strategy failed sandbox validation.', errors: validation.errors || [] },
      };
    }

    const inserted = await tradingDal.createCustomStrategy({
      userId,
      name,
      description,
      symbolDefault,
      code,
      isActive: b.is_active !== false,
    });
    return { status: 201 as const, body: { strategy: serializeCustomStrategy(inserted) } };
  }

  async updateCustomStrategy(userId: number, id: number, b: Record<string, unknown>) {
    const existing = await tradingDal.findCustomStrategy(id, userId);
    if (!existing) return { status: 404 as const, body: { error: 'Custom strategy not found.' } };

    const name = String(b.name ?? existing.name).trim().slice(0, 80);
    const description = String(b.description ?? existing.description).trim().slice(0, 300);
    const symbolDefault = String(b.symbol_default ?? existing.symbolDefault).trim().toUpperCase();
    const code = typeof b.code === 'string' ? b.code : existing.code;
    const isActive = b.is_active !== undefined ? Boolean(b.is_active) : existing.isActive;
    if (!name) return { status: 400 as const, body: { error: 'Strategy name cannot be empty.' } };
    if (!findInstrument(symbolDefault)) return { status: 400 as const, body: { error: `Unknown default symbol: ${symbolDefault}` } };

    const validation = await runPythonJson<{ valid: boolean; errors: string[] }>(
      'custom_runner.py',
      { mode: 'validate', code },
      8000
    );
    if (!validation.valid) {
      return {
        status: 400 as const,
        body: { error: validation.errors?.[0] || 'Strategy failed sandbox validation.', errors: validation.errors || [] },
      };
    }

    const updated = await tradingDal.updateCustomStrategy(id, userId, { name, description, symbolDefault, code, isActive });
    return { status: 200 as const, body: { strategy: serializeCustomStrategy(updated!) } };
  }

  async deleteCustomStrategy(userId: number, id: number) {
    await tradingDal.deleteCustomStrategy(id, userId);
    return { ok: true };
  }

  async runCustomStrategy(userId: number, id: number, b: Record<string, unknown>) {
    const existing = await tradingDal.findCustomStrategy(id, userId);
    if (!existing) return { status: 404 as const, body: { error: 'Custom strategy not found.' } };

    const symbol = String(b.symbol || existing.symbolDefault || 'RELIANCE').toUpperCase();
    if (!findInstrument(symbol)) return { status: 400 as const, body: { error: `Unknown symbol: ${symbol}` } };

    const sim = await resolveSimulationCandles(symbol, {
      scenario: b.scenario as ReplayScenario | undefined,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date,
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const params = {
      capital: Number(b.capital || cfg.capital_per_stock || 10000),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      sl_atr_mult: Number(b.sl_atr_mult || 1.2),
      tp_atr_mult: Number(b.tp_atr_mult || 1.9),
      trailing_enabled: b.trailing_enabled !== false,
    };

    const result = await runPythonJson<{
      valid: boolean;
      errors: string[];
      metrics?: Record<string, unknown>;
      [key: string]: unknown;
    }>(
      'custom_runner.py',
      { mode: 'run', code: existing.code, symbol: sim.symbol, candles: sim.candles, params },
      12000
    );

    if (!result.valid) {
      return {
        status: 400 as const,
        body: { error: result.errors?.[0] || 'Custom strategy execution failed.', ...result, market_window: sim.market_window },
      };
    }

    const updated = await tradingDal.updateCustomStrategy(id, userId, {
      lastResultJson: {
        symbol: sim.symbol,
        scenario: sim.market_window.scenario,
        market_window: sim.market_window,
        ran_at: new Date().toISOString(),
        metrics: result.metrics || {},
      },
    });

    await tradingDal.insertStrategyRun(
      userId,
      `custom:${existing.name.slice(0, 40)}`,
      sim.symbol,
      { ...params, market_window: sim.market_window },
      (result.metrics || {}) as Record<string, unknown>
    );

    return {
      status: 200 as const,
      body: { strategy: serializeCustomStrategy(updated!), market_window: sim.market_window, ...result },
    };
  }

  async runStrategyArena(userId: number, b: Record<string, unknown>) {
    const sim = await resolveSimulationCandles(String(b.symbol || 'RELIANCE'), {
      scenario: b.scenario as ReplayScenario | undefined,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date,
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const result = await runPythonJson<Record<string, unknown>>('strategy_arena.py', {
      symbol: sim.symbol,
      candles: sim.candles,
      capital: Number(b.capital || cfg.capital_per_stock || 10000),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
    });
    return { ...result, market_window: sim.market_window };
  }
}

export const strategyBll = new StrategyBll();
