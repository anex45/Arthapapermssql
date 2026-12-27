import { tradingDal } from '../dal/trading.dal.ts';
import { computeNseIntradayCharges, solveTargetForNetProfit } from '../fees.ts';
import { NSE_UNIVERSE, REPLAY_SCENARIOS, findInstrument, type ReplayScenario } from '../instruments.ts';
import {
  broadcast,
  closePaperPosition,
  getLatestPrice,
  getLiveFeedStatus,
  getReplayState,
  getTodayNetStats,
  getVisibleCandlesMap,
  loadReplayScenario,
  openPaperPosition,
  runAutoTraderStep,
  setReplaySpeed,
  squareOffAllPositions,
  startLiveFeed,
  startReplay,
  stepReplayForward,
  stopLiveFeed,
  stopReplay,
} from '../paperEngine.ts';
import { runPythonJson } from '../pythonRunner.ts';
import { sendTelegramAlert } from '../telegramService.ts';
import {
  AutoDataMode,
  AutoStrategySource,
  BUILTIN_STRATEGY_KEYS,
  ExitReason,
  TradeDirection,
  TradeMode,
} from '../../shared/enums.ts';

const ALLOWED_BUILTIN_SET = new Set<string>(BUILTIN_STRATEGY_KEYS);

export class TradingBll {
  async placeOrder(
    userId: number,
    input: {
      symbol: string;
      direction: string;
      qty: number;
      leverage: number;
      stop_loss: number;
      target_price: number;
      trailing_trigger?: number;
      strategy_tag?: string;
      rationale?: string;
    }
  ) {
    const dir = input.direction.toUpperCase() === TradeDirection.SHORT ? TradeDirection.SHORT : TradeDirection.BUY;
    const pos = await openPaperPosition({
      userId,
      symbol: input.symbol,
      direction: dir,
      qty: input.qty,
      leverage: input.leverage,
      stop_loss: input.stop_loss,
      target_price: input.target_price,
      trailing_trigger: input.trailing_trigger,
      strategy_tag: input.strategy_tag || 'Manual Ticket',
      rationale: input.rationale || 'User-initiated capital-aware bracket paper order.',
    });
    return {
      ok: true,
      paper_trading_only: true,
      position: pos,
      stats: await getTodayNetStats(userId),
    };
  }

  async modifyPositionBracket(
    userId: number,
    positionId: number,
    stopLoss?: number,
    targetPrice?: number
  ) {
    const existing = await tradingDal.findPositionByIdForUser(positionId, userId);
    if (!existing) return null;

    const sl = stopLoss !== undefined ? stopLoss : Number(existing.stopLoss);
    const tp = targetPrice !== undefined ? targetPrice : Number(existing.targetPrice);
    const updated = await tradingDal.updatePositionBracket(positionId, userId, sl, tp);
    await tradingDal.insertDecision(
      'MODIFY_BRACKET',
      existing.symbol,
      getLatestPrice(existing.symbol),
      `Updated SL to ₹${sl.toFixed(2)} and Target to ₹${tp.toFixed(2)}.`,
      existing.mode,
      userId
    );
    broadcast('positions_updated', { action: 'modify', id: positionId });
    return { ok: true, position: updated };
  }

  async closePosition(userId: number, positionId: number) {
    const existing = await tradingDal.findPositionByIdForUser(positionId, userId);
    if (!existing) return null;

    const exitPrice = getLatestPrice(existing.symbol);
    const result = await closePaperPosition(positionId, exitPrice, ExitReason.MANUAL_EXIT, userId);
    return { ok: true, result, stats: await getTodayNetStats(userId) };
  }

  async squareOffAll(userId: number) {
    const results = await squareOffAllPositions(ExitReason.MANUAL_SQUAREOFF_ALL, userId);
    return { ok: true, closed: results, stats: await getTodayNetStats(userId) };
  }

  async getJournal(userId: number) {
    const [trades, positions, decisions, stats, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId, 200),
      tradingDal.listPositionsByUser(userId),
      tradingDal.listDecisionsByUser(userId, 150),
      getTodayNetStats(userId),
      tradingDal.getRiskConfig(userId),
    ]);

    const ascTrades = [...trades].reverse();
    let eqVal = Number(cfg.capital_per_stock || 10000);
    const equityCurve = [{ trade: 0, label: 'Start', equity: Math.round(eqVal * 100) / 100 }];
    ascTrades.forEach((t, idx) => {
      eqVal += Number(t.net_pnl || 0);
      equityCurve.push({ trade: idx + 1, label: `${t.symbol} #${t.id}`, equity: Math.round(eqVal * 100) / 100 });
    });

    const buckets = ['09:15–10:00', '10:00–11:00', '11:00–12:30', '12:30–14:00', '14:00–15:15'];
    const heatmap = buckets.map((b) => ({ bucket: b, trades: 0, wins: 0, win_rate: 0, net_pnl: 0 }));
    for (const t of trades) {
      const dt = String(t.opened_at || '');
      const hhmm = dt.includes('T') ? dt.split('T')[1].slice(0, 5) : '10:30';
      let idx = 1;
      if (hhmm < '10:00') idx = 0;
      else if (hhmm < '11:00') idx = 1;
      else if (hhmm < '12:30') idx = 2;
      else if (hhmm < '14:00') idx = 3;
      else idx = 4;
      heatmap[idx].trades += 1;
      if (Number(t.net_pnl) > 0) heatmap[idx].wins += 1;
      heatmap[idx].net_pnl = Math.round((heatmap[idx].net_pnl + Number(t.net_pnl)) * 100) / 100;
    }
    for (const h of heatmap) {
      h.win_rate = h.trades ? Math.round((h.wins / h.trades) * 1000) / 10 : 0;
    }

    return { trades, positions, decisions, stats, equity_curve: equityCurve, heatmap };
  }

  async getStrategyStockAttribution(userId: number) {
    const [trades, runRows] = await Promise.all([
      tradingDal.listTradesByUser(userId),
      tradingDal.listRawStrategyRuns(userId, 200),
    ]);

    type TradeDetail = {
      id: number;
      direction: string;
      mode: string;
      qty: number;
      leverage: number;
      entry_price: number;
      exit_price: number;
      stop_loss: number;
      target_price: number;
      gross_pnl: number;
      total_charges: number;
      net_pnl: number;
      exit_reason: string;
      rationale: string;
      opened_at: string;
      closed_at: string;
    };

    type ComboBucket = {
      key: string;
      strategy_tag: string;
      symbol: string;
      sector: string;
      trades_count: number;
      wins: number;
      losses: number;
      gross_pnl: number;
      total_charges: number;
      net_pnl: number;
      best_trade: number;
      worst_trade: number;
      qty_sum: number;
      leverage_sum: number;
      modes: Set<string>;
      directions: Set<string>;
      last_traded_at: string;
      trades: TradeDetail[];
    };

    const buckets = new Map<string, ComboBucket>();

    for (const t of trades) {
      const strategyTag = String(t.strategy_tag || 'Manual');
      const symbol = String(t.symbol || 'UNKNOWN').toUpperCase();
      const key = `${strategyTag}::${symbol}`;
      const net = Number(t.net_pnl || 0);
      const gross = Number(t.gross_pnl || 0);
      const charges = Number(t.total_charges || 0);
      const qty = Number(t.qty || 0);
      const leverage = Number(t.leverage || 1);
      const mode = String(t.mode || TradeMode.REPLAY) === TradeMode.LIVE ? TradeMode.LIVE : TradeMode.REPLAY;
      const direction = String(t.direction || TradeDirection.BUY).toUpperCase();
      const closedAt = String(t.closed_at || '');

      let b = buckets.get(key);
      if (!b) {
        b = {
          key,
          strategy_tag: strategyTag,
          symbol,
          sector: String(t.sector || 'NSE'),
          trades_count: 0,
          wins: 0,
          losses: 0,
          gross_pnl: 0,
          total_charges: 0,
          net_pnl: 0,
          best_trade: net,
          worst_trade: net,
          qty_sum: 0,
          leverage_sum: 0,
          modes: new Set(),
          directions: new Set(),
          last_traded_at: closedAt,
          trades: [],
        };
        buckets.set(key, b);
      }

      b.trades_count += 1;
      if (net > 0) b.wins += 1;
      else if (net < 0) b.losses += 1;
      b.gross_pnl += gross;
      b.total_charges += charges;
      b.net_pnl += net;
      b.best_trade = Math.max(b.best_trade, net);
      b.worst_trade = Math.min(b.worst_trade, net);
      b.qty_sum += qty;
      b.leverage_sum += leverage;
      b.modes.add(mode);
      b.directions.add(direction);
      if (closedAt > b.last_traded_at) b.last_traded_at = closedAt;

      b.trades.push({
        id: t.id,
        direction,
        mode,
        qty,
        leverage,
        entry_price: Number(t.entry_price || 0),
        exit_price: Number(t.exit_price || 0),
        stop_loss: Number(t.stop_loss || 0),
        target_price: Number(t.target_price || 0),
        gross_pnl: Math.round(gross * 100) / 100,
        total_charges: Math.round(charges * 100) / 100,
        net_pnl: Math.round(net * 100) / 100,
        exit_reason: String(t.exit_reason || ''),
        rationale: String(t.rationale || ''),
        opened_at: String(t.opened_at || ''),
        closed_at: closedAt,
      });
    }

    const parsedRuns = runRows.map((r) => ({
      id: r.id,
      run_type: r.runType || 'backtest',
      symbol: (r.symbol || '').toUpperCase(),
      params: (r.paramsJson ?? {}) as Record<string, unknown>,
      summary: (r.summaryJson ?? {}) as Record<string, unknown>,
      created_at: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    }));

    const groups = Array.from(buckets.values())
      .map((b) => ({
        key: b.key,
        strategy_tag: b.strategy_tag,
        symbol: b.symbol,
        sector: b.sector,
        trades_count: b.trades_count,
        wins: b.wins,
        losses: b.losses,
        win_rate: b.trades_count ? Math.round((b.wins / b.trades_count) * 1000) / 10 : 0,
        gross_pnl: Math.round(b.gross_pnl * 100) / 100,
        total_charges: Math.round(b.total_charges * 100) / 100,
        net_pnl: Math.round(b.net_pnl * 100) / 100,
        avg_net: b.trades_count ? Math.round((b.net_pnl / b.trades_count) * 100) / 100 : 0,
        best_trade: Math.round(b.best_trade * 100) / 100,
        worst_trade: Math.round(b.worst_trade * 100) / 100,
        avg_qty: b.trades_count ? Math.round(b.qty_sum / b.trades_count) : 0,
        avg_leverage: b.trades_count ? Math.round((b.leverage_sum / b.trades_count) * 10) / 10 : 1,
        modes: Array.from(b.modes),
        directions: Array.from(b.directions),
        last_traded_at: b.last_traded_at,
        trades: b.trades,
        matching_runs: parsedRuns.filter((r) => r.symbol === b.symbol).slice(0, 5),
      }))
      .sort((a, b) => b.net_pnl - a.net_pnl);

    const profitableCount = groups.filter((g) => g.net_pnl > 0).length;
    const losingCount = groups.filter((g) => g.net_pnl < 0).length;
    const totalNet = groups.reduce((a, g) => a + g.net_pnl, 0);
    const totalCharges = groups.reduce((a, g) => a + g.total_charges, 0);

    return {
      groups,
      backtest_runs: parsedRuns.slice(0, 30),
      totals: {
        combos: groups.length,
        profitable_combos: profitableCount,
        losing_combos: losingCount,
        total_trades: trades.length,
        total_net_pnl: Math.round(totalNet * 100) / 100,
        total_charges: Math.round(totalCharges * 100) / 100,
        best_combo: groups[0]
          ? { strategy_tag: groups[0].strategy_tag, symbol: groups[0].symbol, net_pnl: groups[0].net_pnl }
          : null,
        worst_combo:
          groups.length > 0
            ? (() => {
                const worst = [...groups].sort((a, b) => a.net_pnl - b.net_pnl)[0];
                return { strategy_tag: worst.strategy_tag, symbol: worst.symbol, net_pnl: worst.net_pnl };
              })()
            : null,
      },
    };
  }

  calculateFees(input: {
    entry_price?: number;
    exit_price?: number;
    qty?: number;
    direction?: string;
    slippage_bps?: number;
    target_net_profit?: number;
    leverage?: number;
  }) {
    const entry = Number(input.entry_price || 1000);
    const exit = Number(input.exit_price || 1010);
    const qty = Math.max(1, Math.floor(Number(input.qty || 10)));
    const direction = String(input.direction || TradeDirection.BUY).toUpperCase() === TradeDirection.SHORT
      ? TradeDirection.SHORT
      : TradeDirection.BUY;
    const slippageBps = Math.max(0, Number(input.slippage_bps ?? 5));
    const targetNet = Number(input.target_net_profit ?? 100);
    const leverage = Math.max(1, Math.min(5, Number(input.leverage ?? 5)));

    const breakdown = computeNseIntradayCharges(entry, exit, qty, direction, slippageBps);
    const solved = solveTargetForNetProfit(entry, qty, targetNet, direction, slippageBps);
    return {
      capital_1x: Math.round(entry * qty * 100) / 100,
      margin_required: Math.round(((entry * qty) / leverage) * 100) / 100,
      leverage,
      breakdown,
      solved_target: solved,
    };
  }

  getReplayStatus() {
    return { replay: getReplayState(), scenarios: REPLAY_SCENARIOS };
  }

  async loadReplay(
    userId: number,
    scenario: ReplayScenario,
    cursor: number,
    windowInput?: { market_days?: unknown; start_date?: unknown; end_date?: unknown }
  ) {
    return loadReplayScenario(scenario, cursor, userId, windowInput);
  }

  async stepReplay(userId: number, bars: number) {
    return stepReplayForward(bars, userId);
  }

  playReplay(userId: number, speed?: number) {
    return startReplay(speed, userId);
  }

  pauseReplay() {
    return stopReplay();
  }

  changeReplaySpeed(speed: number) {
    return setReplaySpeed(speed);
  }

  async getRiskState(userId: number) {
    return { config: await tradingDal.getRiskConfig(userId), stats: await getTodayNetStats(userId) };
  }

  async updateRiskState(userId: number, b: Record<string, unknown>) {
    const cur = await tradingDal.getRiskConfig(userId);
    const nextWeights =
      b.strategy_weights && typeof b.strategy_weights === 'object'
        ? (b.strategy_weights as Record<string, number>)
        : cur.strategy_weights;
    const killActive = b.kill_switch_active !== undefined ? Boolean(b.kill_switch_active) : cur.kill_switch_active;
    const autoActive = killActive
      ? false
      : b.auto_trader_active !== undefined
      ? Boolean(b.auto_trader_active)
      : cur.auto_trader_active;
    const trackedSymbols: string[] = Array.isArray(b.tracked_symbols)
      ? Array.from(
          new Set<string>(
            b.tracked_symbols
              .map((s: unknown) => String(s).toUpperCase())
              .filter((s: string) => Boolean(findInstrument(s)))
          )
        )
      : cur.tracked_symbols;

    const autoBuiltinStrategies: string[] = Array.isArray(b.auto_builtin_strategies)
      ? Array.from(
          new Set<string>(b.auto_builtin_strategies.map((x: unknown) => String(x)).filter((x: string) => ALLOWED_BUILTIN_SET.has(x)))
        )
      : cur.auto_builtin_strategies;

    const autoStrategySource =
      b.auto_strategy_source === AutoStrategySource.CUSTOM_SCRIPT
        ? AutoStrategySource.CUSTOM_SCRIPT
        : b.auto_strategy_source === AutoStrategySource.PREDEFINED_SELECTED
        ? AutoStrategySource.PREDEFINED_SELECTED
        : b.auto_strategy_source === AutoStrategySource.BUILTIN_CONFLUENCE
        ? AutoStrategySource.BUILTIN_CONFLUENCE
        : cur.auto_strategy_source;

    const autoCustomStrategyId =
      b.auto_custom_strategy_id !== undefined
        ? b.auto_custom_strategy_id === null || b.auto_custom_strategy_id === ''
          ? null
          : Number(b.auto_custom_strategy_id)
        : cur.auto_custom_strategy_id;

    await tradingDal.updateRiskConfigFields(userId, {
      capitalPerStock: Number(b.capital_per_stock ?? cur.capital_per_stock),
      netTargetPerTrade: Number(b.net_target_per_trade ?? cur.net_target_per_trade),
      dailyProfitGoal: Number(b.daily_profit_goal ?? cur.daily_profit_goal),
      dailyMaxLoss: Number(b.daily_max_loss ?? cur.daily_max_loss),
      maxOpenPositions: Math.max(1, Math.min(10, Number(b.max_open_positions ?? cur.max_open_positions))),
      paperSlippageBps: Math.max(0, Math.min(50, Number(b.paper_slippage_bps ?? cur.paper_slippage_bps))),
      maxConsecutiveLosses: Math.max(1, Number(b.max_consecutive_losses ?? cur.max_consecutive_losses)),
      sectorCap: Math.max(1, Number(b.sector_cap ?? cur.sector_cap)),
      leverage: Math.max(1, Math.min(5, Number(b.leverage ?? cur.leverage))),
      riskTier: String(b.risk_tier ?? cur.risk_tier),
      adxMinThreshold: Number(b.adx_min_threshold ?? cur.adx_min_threshold),
      dailyGoalLockEnabled:
        b.daily_goal_lock_enabled !== undefined ? Boolean(b.daily_goal_lock_enabled) : cur.daily_goal_lock_enabled,
      trailingStopEnabled:
        b.trailing_stop_enabled !== undefined ? Boolean(b.trailing_stop_enabled) : cur.trailing_stop_enabled,
      regimeFilterEnabled:
        b.regime_filter_enabled !== undefined ? Boolean(b.regime_filter_enabled) : cur.regime_filter_enabled,
      killSwitchActive: killActive,
      killSwitchReason: killActive ? String(b.kill_switch_reason || cur.kill_switch_reason || 'Manual emergency lock') : '',
      dailyGoalLocked: b.daily_goal_locked !== undefined ? Boolean(b.daily_goal_locked) : cur.daily_goal_locked,
      autoTraderActive: autoActive,
      autoDataMode:
        b.auto_data_mode === AutoDataMode.LIVE_UPSTOX_PAPER
          ? AutoDataMode.LIVE_UPSTOX_PAPER
          : b.auto_data_mode === AutoDataMode.REPLAY_PAPER
          ? AutoDataMode.REPLAY_PAPER
          : cur.auto_data_mode,
      onlySellOnProfit: b.only_sell_on_profit !== undefined ? Boolean(b.only_sell_on_profit) : cur.only_sell_on_profit,
      enforceMisCutoff: b.enforce_mis_cutoff !== undefined ? Boolean(b.enforce_mis_cutoff) : cur.enforce_mis_cutoff,
      liveFeedIntervalMs: Math.max(100, Math.min(10000, Number(b.live_feed_interval_ms ?? cur.live_feed_interval_ms))),
      autoStrategySource,
      autoBuiltinStrategies: autoBuiltinStrategies.length ? autoBuiltinStrategies : cur.auto_builtin_strategies,
      autoCustomStrategyId,
      trackedSymbols,
      strategyWeights: nextWeights,
    });

    if (b.kill_switch_active === true) {
      stopLiveFeed();
      await squareOffAllPositions(ExitReason.KILL_SWITCH_EXIT, userId);
      await tradingDal.insertDecision(
        'KILL_SWITCH',
        '',
        null,
        'Emergency Kill Switch triggered manually. Open positions squared off and auto-trading locked.',
        getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
        userId
      );
      void sendTelegramAlert('EMERGENCY KILL SWITCH engaged in ArthaPaper. All paper positions squared off.', 'KILL_SWITCH');
    } else if (b.kill_switch_active === false && cur.kill_switch_active) {
      await tradingDal.insertDecision(
        'KILL_SWITCH_RESET',
        '',
        null,
        'Risk Kill Switch manually reset by user.',
        getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
        userId
      );
    }

    const updatedCfg = await tradingDal.getRiskConfig(userId);
    broadcast('config_updated', updatedCfg);
    return { config: updatedCfg, stats: await getTodayNetStats(userId) };
  }

  getLiveFeedState() {
    return getLiveFeedStatus();
  }

  async startLiveFeed(userId: number, requestedInterval?: number) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const intervalMs = Number(requestedInterval || cfg.live_feed_interval_ms || 1000);
    return startLiveFeed(intervalMs, userId);
  }

  stopLiveFeed() {
    return stopLiveFeed();
  }

  async startAutoTrader(userId: number, b: Record<string, unknown>) {
    const cur = await tradingDal.getRiskConfig(userId);
    const trackedSymbols: string[] = Array.isArray(b.tracked_symbols)
      ? Array.from(
          new Set(
            b.tracked_symbols
              .map((s: unknown) => String(s).toUpperCase())
              .filter((s: string) => Boolean(findInstrument(s)))
          )
        )
      : cur.tracked_symbols;

    const capital = Math.max(500, Number(b.capital_per_stock ?? cur.capital_per_stock));
    const dailyGoal = Math.max(1, Number(b.daily_profit_goal ?? cur.daily_profit_goal));
    const maxOpen = Math.max(1, Math.min(10, Number(b.max_open_positions ?? (trackedSymbols.length || cur.max_open_positions))));
    const leverage = Math.max(1, Math.min(5, Number(b.leverage ?? cur.leverage)));
    const riskTier = String(b.risk_tier ?? cur.risk_tier);
    const onlySellOnProfit = b.only_sell_on_profit !== undefined ? Boolean(b.only_sell_on_profit) : cur.only_sell_on_profit;
    const enforceMis = b.enforce_mis_cutoff !== undefined ? Boolean(b.enforce_mis_cutoff) : cur.enforce_mis_cutoff;
    const autoDataMode =
      b.auto_data_mode === AutoDataMode.LIVE_UPSTOX_PAPER ? AutoDataMode.LIVE_UPSTOX_PAPER : AutoDataMode.REPLAY_PAPER;
    const intervalMs = Math.max(100, Math.min(10000, Number(b.live_feed_interval_ms ?? cur.live_feed_interval_ms ?? 1000)));
    const autoStrategySource =
      b.auto_strategy_source === AutoStrategySource.CUSTOM_SCRIPT
        ? AutoStrategySource.CUSTOM_SCRIPT
        : b.auto_strategy_source === AutoStrategySource.PREDEFINED_SELECTED
        ? AutoStrategySource.PREDEFINED_SELECTED
        : b.auto_strategy_source === AutoStrategySource.BUILTIN_CONFLUENCE
        ? AutoStrategySource.BUILTIN_CONFLUENCE
        : cur.auto_strategy_source;

    const autoBuiltinStrategies: string[] = Array.isArray(b.auto_builtin_strategies)
      ? Array.from(
          new Set<string>(b.auto_builtin_strategies.map((x: unknown) => String(x)).filter((x: string) => ALLOWED_BUILTIN_SET.has(x)))
        )
      : cur.auto_builtin_strategies;

    const autoCustomStrategyId =
      b.auto_custom_strategy_id !== undefined
        ? b.auto_custom_strategy_id === null || b.auto_custom_strategy_id === ''
          ? null
          : Number(b.auto_custom_strategy_id)
        : cur.auto_custom_strategy_id;

    if (autoStrategySource === AutoStrategySource.CUSTOM_SCRIPT && !autoCustomStrategyId) {
      throw new Error('Select one of your saved Custom Python strategies before starting.');
    }

    const updatedCfg = await tradingDal.updateRiskConfigFields(userId, {
      capitalPerStock: capital,
      dailyProfitGoal: dailyGoal,
      netTargetPerTrade: dailyGoal,
      maxOpenPositions: maxOpen,
      leverage,
      riskTier,
      onlySellOnProfit,
      enforceMisCutoff: enforceMis,
      autoDataMode,
      liveFeedIntervalMs: intervalMs,
      autoStrategySource,
      autoBuiltinStrategies: autoBuiltinStrategies.length ? autoBuiltinStrategies : cur.auto_builtin_strategies,
      autoCustomStrategyId,
      trackedSymbols: trackedSymbols.length ? trackedSymbols : cur.tracked_symbols,
      killSwitchActive: false,
      dailyGoalLocked: false,
      autoTraderActive: true,
    });

    const stratLabel =
      autoStrategySource === AutoStrategySource.CUSTOM_SCRIPT
        ? `Custom Script #${autoCustomStrategyId}`
        : autoStrategySource === AutoStrategySource.PREDEFINED_SELECTED
        ? `Predefined (${autoBuiltinStrategies.join(', ')})`
        : 'All 6 Built-in Confluence';

    await tradingDal.insertDecision(
      'AUTO_ARMED',
      '',
      null,
      `Started Auto-Trader (${autoDataMode === AutoDataMode.LIVE_UPSTOX_PAPER ? 'Live Upstox Quotes -> Paper' : 'Replay Test -> Paper'}) | Strategy: ${stratLabel} | Capital ₹${capital} | Goal ₹${dailyGoal} | ${trackedSymbols.length || cur.tracked_symbols.length} tracked stock(s) | ${onlySellOnProfit ? 'Wait-for-Profit exit' : 'Bracket SL/TP exit'}.`,
      autoDataMode === AutoDataMode.LIVE_UPSTOX_PAPER ? TradeMode.LIVE : TradeMode.REPLAY,
      userId
    );

    if (autoDataMode === AutoDataMode.LIVE_UPSTOX_PAPER) {
      await startLiveFeed(intervalMs, userId);
    } else {
      stopLiveFeed();
      if (b.execute_now !== false) {
        await runAutoTraderStep(userId);
      }
      if (b.start_replay !== false) {
        startReplay(Number(b.replay_speed || 4), userId);
      }
    }

    broadcast('config_updated', updatedCfg);
    return {
      config: updatedCfg,
      stats: await getTodayNetStats(userId),
      live_feed: getLiveFeedStatus(),
      replay: getReplayState(),
    };
  }

  async stopAutoTrader(userId: number) {
    const updatedCfg = await tradingDal.updateRiskConfigFields(userId, { autoTraderActive: false });
    stopReplay();
    stopLiveFeed();
    await tradingDal.insertDecision(
      'AUTO_PAUSED',
      '',
      null,
      'Auto-Trader stopped manually. Open paper positions remain tracked.',
      getReplayState().data_source === 'upstox_live' ? TradeMode.LIVE : TradeMode.REPLAY,
      userId
    );
    broadcast('config_updated', updatedCfg);
    return {
      config: updatedCfg,
      stats: await getTodayNetStats(userId),
      live_feed: getLiveFeedStatus(),
      replay: getReplayState(),
    };
  }

  async getTopPicks(userId: number, query: { scope?: string; capital?: number; leverage?: number }) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    const scope = query.scope || 'all';
    const capital = Math.max(500, Number(query.capital || cfg.capital_per_stock || 10000));
    const leverage = Math.max(1, Math.min(5, Number(query.leverage || cfg.leverage || 5)));
    const slippageBps = Number(cfg.paper_slippage_bps || 5);

    const pool =
      scope === 'tracked' && cfg.tracked_symbols.length
        ? NSE_UNIVERSE.filter((i) => cfg.tracked_symbols.includes(i.symbol))
        : NSE_UNIVERSE;

    const scan = await runPythonJson<{
      overall_regime: string;
      stocks: Array<{
        symbol: string;
        name: string;
        sector: string;
        ltp: number;
        day_change_pct: number;
        action: 'BUY' | 'SHORT' | 'WAIT';
        direction: 'BUY' | 'SHORT';
        suggested_sl: number;
        suggested_target: number;
        stop_distance: number;
        confidence: number;
        score: number;
        estimated_win_rate: number;
        agreeing_strategies: number;
        total_strategies: number;
        regime: string;
        adx: number;
        rsi: number;
        vwap: number;
        rvol: number;
        atr_pct: number;
        signals: Record<string, { label: string; signal: number; weight: number; note: string }>;
      }>;
    }>('intraday_scanner.py', {
      strategy_weights: cfg.strategy_weights,
      instruments: pool.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    });

    const picks = scan.stocks
      .map((s) => {
        const qty = Math.max(1, Math.floor((capital * leverage) / Math.max(s.ltp, 1)));
        const ch = computeNseIntradayCharges(s.ltp, s.suggested_target, qty, s.direction, slippageBps);
        const slCh = computeNseIntradayCharges(s.ltp, s.suggested_sl, qty, s.direction, slippageBps);
        const winningStrategies = Object.values(s.signals || {})
          .filter((sig) => (s.direction === TradeDirection.BUY ? sig.signal > 0 : sig.signal < 0))
          .map((sig) => ({ label: sig.label, note: sig.note }));
        const movePct = s.ltp > 0 ? Math.abs(((s.suggested_target - s.ltp) / s.ltp) * 100) : 0;
        const expectedScore = ch.net_pnl * (s.estimated_win_rate / 100);
        return {
          symbol: s.symbol,
          name: s.name,
          sector: s.sector,
          ltp: s.ltp,
          day_change_pct: s.day_change_pct,
          action: s.action,
          direction: s.direction,
          qty,
          margin_used: Math.round(((s.ltp * qty) / leverage) * 100) / 100,
          target_price: s.suggested_target,
          stop_loss: s.suggested_sl,
          move_pct: Math.round(movePct * 100) / 100,
          expected_gross: ch.gross_pnl,
          expected_charges: ch.total_charges,
          expected_net_profit: ch.net_pnl,
          max_loss_net: slCh.net_pnl,
          estimated_win_rate: s.estimated_win_rate,
          confidence: s.confidence,
          agreeing_strategies: s.agreeing_strategies,
          total_strategies: s.total_strategies,
          winning_strategies: winningStrategies,
          regime: s.regime,
          adx: s.adx,
          rsi: s.rsi,
          rvol: s.rvol,
          vwap: s.vwap,
          rank_score: Math.round(expectedScore * 100) / 100,
          is_tracked: cfg.tracked_symbols.includes(s.symbol),
        };
      })
      .sort((a, b) => b.confidence - a.confidence || b.expected_net_profit - a.expected_net_profit);

    return {
      overall_regime: scan.overall_regime,
      capital,
      leverage,
      scope,
      data_source: getReplayState().data_source,
      picks,
    };
  }
}

export const tradingBll = new TradingBll();
