import { and, asc, count, eq } from 'drizzle-orm';
import { db, getRiskConfig, logDecision, resolveOwnerUserId, serializePosition } from './db.ts';
import { customStrategies, paperPositions, paperTrades, priceAlerts, riskConfigs } from '../src/db/schema.ts';
import { computeNseIntradayCharges, solveTargetForNetProfit } from './fees.ts';
import {
  NSE_UNIVERSE,
  findInstrument,
  generateMultiDayCandles,
  generateSessionCandles,
  getIstTodayString,
  getLatestMarketDay,
  resolveMarketWindow,
  type Candle,
  type MarketWindow,
  type MarketWindowInput,
  type ReplayScenario,
} from './instruments.ts';
import { runPythonJson } from './pythonRunner.ts';
import { sendTelegramAlert } from './telegramService.ts';
import {
  fetchUpstoxHistorical5mCandles,
  fetchUpstoxIntradayCandles,
  fetchUpstoxLiveLtps,
  fetchUpstoxTradingDates,
  hasActiveUpstoxToken,
} from './upstoxService.ts';

export const PAPER_TRADING_ONLY = true;

type Listener = (event: string, payload: unknown) => void;
const sseListeners = new Set<Listener>();

export function subscribeEvents(fn: Listener) {
  sseListeners.add(fn);
  return () => sseListeners.delete(fn);
}

export function broadcast(event: string, payload: unknown) {
  for (const fn of sseListeners) {
    try {
      fn(event, payload);
    } catch {
      // Ignore disconnected listener
    }
  }
}

// Replay engine state
let replayScenario: ReplayScenario = 'trending_bull';
let replayWindow: MarketWindow = resolveMarketWindow({ market_days: 1 });
let replayCalendarSource: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback' = 'weekday_fallback';
let replayCursor = 24;
let replayPlaying = false;
let replaySpeed = 4;
let replayTimer: NodeJS.Timeout | null = null;
let sessionCandlesCache: Record<string, Candle[]> = {};
let dataSourceLabel: 'replay_snapshot' | 'upstox_live' = 'replay_snapshot';

// Adaptive non-overlapping Upstox live quote feed state
let liveFeedActive = false;
let liveFeedIntervalMs = 1000;
let liveFeedTimer: NodeJS.Timeout | null = null;
let liveFeedInFlight = false;
let liveFeedTickCount = 0;
let liveFeedLastTickAt = '';
let liveFeedLastLatencyMs = 0;
let liveFeedStatus: 'stopped' | 'streaming' | 'waiting_for_token' | 'error' = 'stopped';
let liveFeedLastError = '';
let lastAutoStepMs = 0;

export function getLiveFeedStatus() {
  return {
    active: liveFeedActive,
    status: liveFeedStatus,
    interval_ms: liveFeedIntervalMs,
    tick_count: liveFeedTickCount,
    last_tick_at: liveFeedLastTickAt,
    latency_ms: liveFeedLastLatencyMs,
    last_error: liveFeedLastError,
    data_source: dataSourceLabel,
  };
}

function rebuildReplayCache(scenario: ReplayScenario, window?: MarketWindow) {
  replayScenario = scenario;
  replayWindow = window && window.dates.length ? window : replayWindow;
  const next: Record<string, Candle[]> = {};
  for (const inst of NSE_UNIVERSE) {
    next[inst.symbol] = generateMultiDayCandles(inst, scenario, replayWindow);
  }
  sessionCandlesCache = next;
  dataSourceLabel = 'replay_snapshot';
}

export async function refreshReplayCalendarWindow(): Promise<void> {
  const { window, calendar_source } = await fetchUpstoxTradingDates({
    market_days: replayWindow.market_days,
  });
  replayCalendarSource = calendar_source;
  if (dataSourceLabel === 'replay_snapshot') {
    rebuildReplayCache(replayScenario, window);
    broadcast('replay_tick', getReplayState());
  }
}

// Initialize initial replay session cache immediately
rebuildReplayCache('trending_bull', replayWindow);

export function getVisibleCandlesMap(): Record<string, Candle[]> {
  const out: Record<string, Candle[]> = {};
  for (const inst of NSE_UNIVERSE) {
    const full = sessionCandlesCache[inst.symbol] || generateMultiDayCandles(inst, replayScenario, replayWindow);
    out[inst.symbol] =
      dataSourceLabel === 'upstox_live' ? full : full.slice(0, Math.min(full.length, Math.max(8, replayCursor)));
  }
  return out;
}

export function getFullCandles(symbol: string): Candle[] {
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  return sessionCandlesCache[inst.symbol] || generateMultiDayCandles(inst, replayScenario, replayWindow);
}

export function getVisibleCandles(symbol: string): Candle[] {
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  const map = getVisibleCandlesMap();
  return map[inst.symbol] || [];
}

export function getLatestPrice(symbol: string): number {
  const arr = getVisibleCandles(symbol);
  if (!arr.length) {
    const inst = findInstrument(symbol);
    return inst ? inst.base_price : 1000;
  }
  return arr[arr.length - 1].close;
}

export function getReplayWindow(): MarketWindow {
  return replayWindow;
}

export function getReplayState() {
  const sample = sessionCandlesCache[NSE_UNIVERSE[0].symbol] || [];
  const totalBars = sample.length;
  const visibleLen = totalBars > 0 ? Math.min(totalBars, Math.max(1, replayCursor)) : 0;
  const currentBar = sample[visibleLen - 1] || sample[0];
  const isLive = dataSourceLabel === 'upstox_live';
  const activeStart = replayWindow.start_date;
  const activeEnd = replayWindow.end_date;
  const activeDays = replayWindow.market_days;
  const activeDates = replayWindow.dates;
  const currentDate = currentBar?.date || activeEnd || getLatestMarketDay();
  const rawTime = currentBar?.time || '09:15';
  const windowLabel = isLive
    ? `${replayWindow.label} · Upstox`
    : replayWindow.label;

  return {
    scenario: replayScenario,
    data_source: dataSourceLabel,
    calendar_source: replayCalendarSource,
    cursor: visibleLen,
    total_bars: totalBars,
    current_time: rawTime,
    current_date: currentDate,
    session_date: activeEnd,
    start_date: activeStart,
    end_date: activeEnd,
    market_days: activeDays,
    dates: activeDates,
    window_label: windowLabel,
    playing: replayPlaying,
    speed: replaySpeed,
  };
}

export async function loadReplayScenario(
  scenario: ReplayScenario,
  startCursor = 24,
  userId?: number,
  windowInput?: MarketWindowInput
) {
  stopReplay();
  const hasExplicitWindow =
    windowInput &&
    (windowInput.market_days !== undefined && windowInput.market_days !== null && windowInput.market_days !== '' ||
      Boolean(windowInput.start_date) ||
      Boolean(windowInput.end_date));

  let nextWindow = replayWindow;
  if (hasExplicitWindow) {
    const resolved = await fetchUpstoxTradingDates({
      market_days: windowInput?.market_days,
      start_date: windowInput?.start_date,
      end_date: windowInput?.end_date,
      fallback_days: replayWindow.market_days,
      fallback_end_date: replayWindow.end_date,
    });
    nextWindow = resolved.window;
    replayCalendarSource = resolved.calendar_source;
  } else if (replayCalendarSource === 'weekday_fallback') {
    const resolved = await fetchUpstoxTradingDates({
      market_days: replayWindow.market_days,
      fallback_days: replayWindow.market_days,
    });
    nextWindow = resolved.window;
    replayCalendarSource = resolved.calendar_source;
  }

  rebuildReplayCache(scenario, nextWindow);
  const totalBars = (sessionCandlesCache[NSE_UNIVERSE[0].symbol] || []).length || 72;
  replayCursor = Math.max(8, Math.min(totalBars, startCursor));
  await logDecision(
    'REPLAY_LOADED',
    '',
    null,
    `Loaded ${scenario.replace('_', ' ')} (${nextWindow.label} · ${replayCalendarSource}) at bar ${replayCursor}/${totalBars}.`,
    'replay',
    userId
  );
  const state = getReplayState();
  broadcast('replay_tick', state);
  return state;
}

export async function refreshLiveUpstoxMarketData(
  userId?: number,
  windowInput?: MarketWindowInput
): Promise<{ usedLive: boolean; message: string; state?: ReturnType<typeof getReplayState> }> {
  if (!hasActiveUpstoxToken()) {
    return {
      usedLive: false,
      message: 'Upstox token expired or unavailable. Continuing on Replay Snapshot (save token in Integrations).',
    };
  }

  const hasWindowArgs = Boolean(
    windowInput &&
      ((windowInput.market_days !== undefined && windowInput.market_days !== null && windowInput.market_days !== '') ||
        windowInput.start_date ||
        windowInput.end_date)
  );
  const resolved = await fetchUpstoxTradingDates(
    hasWindowArgs
      ? { ...windowInput, fallback_days: replayWindow.market_days }
      : {
          market_days: replayWindow.market_days,
          start_date: replayWindow.start_date,
          end_date: replayWindow.end_date,
        }
  );
  replayWindow = resolved.window;
  replayCalendarSource = resolved.calendar_source;

  const ltps = await fetchUpstoxLiveLtps();
  let loaded = 0;
  const batchSize = 6;
  for (let i = 0; i < NSE_UNIVERSE.length; i += batchSize) {
    const batch = NSE_UNIVERSE.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (inst) => {
        const hist = await fetchUpstoxHistorical5mCandles(
          inst.instrument_key,
          replayWindow.start_date,
          replayWindow.end_date
        );
        if (hist && hist.length >= 2) {
          sessionCandlesCache[inst.symbol] = hist;
          loaded += 1;
          return;
        }
        const intra = await fetchUpstoxIntradayCandles(inst.instrument_key);
        if (intra && intra.length >= 2) {
          sessionCandlesCache[inst.symbol] = intra;
          loaded += 1;
          return;
        }
        if (ltps?.[inst.symbol]) {
          const existing = sessionCandlesCache[inst.symbol] || generateSessionCandles(inst, replayScenario, replayWindow.end_date);
          const last = existing[existing.length - 1];
          if (last) {
            last.close = ltps[inst.symbol];
            last.high = Math.max(last.high, ltps[inst.symbol]);
            last.low = Math.min(last.low, ltps[inst.symbol]);
          }
          sessionCandlesCache[inst.symbol] = existing;
        }
      })
    );
  }

  if (loaded === 0 && !ltps) {
    return {
      usedLive: false,
      message: 'Upstox returned no candles/quotes for this date range. Continuing on Replay Snapshot.',
    };
  }

  const sampleDates = Array.from(
    new Set((sessionCandlesCache[NSE_UNIVERSE[0].symbol] || []).map((c) => c.date).filter(Boolean) as string[])
  ).sort();
  if (sampleDates.length > 0) {
    replayWindow = resolveMarketWindow({ resolved_dates: sampleDates });
    replayCalendarSource = 'upstox_historical';
  }

  dataSourceLabel = 'upstox_live';
  replayCursor = Math.max(...Object.values(sessionCandlesCache).map((c) => c.length));
  await evaluatePriceAlerts();
  await logDecision(
    'LIVE_SYNC',
    '',
    null,
    `Synced Upstox historical/live 5m candles (${loaded}/${NSE_UNIVERSE.length} stocks · ${replayWindow.label}).`,
    'live',
    userId
  );
  const state = getReplayState();
  broadcast('market_sync', { data_source: 'upstox_live', loaded, state });
  return { usedLive: true, message: `Synced ${loaded} NSE stocks from Upstox (${replayWindow.label}).`, state };
}

function applyLiveLtpMap(ltps: Record<string, number>) {
  const nowTime = new Date().toLocaleTimeString('en-IN', { hour12: false, hour: '2-digit', minute: '2-digit' });
  for (const [sym, price] of Object.entries(ltps)) {
    const inst = findInstrument(sym);
    if (!inst) continue;
    const existing = sessionCandlesCache[sym] || generateSessionCandles(inst, replayScenario);
    const last = existing[existing.length - 1];
    if (last) {
      last.close = price;
      last.high = Math.max(last.high, price);
      last.low = Math.min(last.low, price);
    } else {
      existing.push({ time: nowTime, open: price, high: price, low: price, close: price, volume: 1 });
    }
    sessionCandlesCache[sym] = existing;
  }
  dataSourceLabel = 'upstox_live';
  replayCursor = Math.max(...Object.values(sessionCandlesCache).map((c) => c.length));
}

async function runLiveFeedCycle() {
  if (!liveFeedActive || liveFeedInFlight) return;
  liveFeedInFlight = true;
  const started = Date.now();
  try {
    const ownerId = await resolveOwnerUserId();
    const cfg = await getRiskConfig(ownerId);
    const symbols = cfg.tracked_symbols.length ? cfg.tracked_symbols : NSE_UNIVERSE.slice(0, 6).map((i) => i.symbol);
    const ltps = await fetchUpstoxLiveLtps(symbols);
    liveFeedLastLatencyMs = Date.now() - started;

    if (!ltps) {
      liveFeedStatus = 'waiting_for_token';
      liveFeedLastError = 'Upstox token missing, expired, or market feed unreachable. Add a valid token in Integrations.';
      broadcast('live_tick', getLiveFeedStatus());
    } else {
      applyLiveLtpMap(ltps);
      liveFeedTickCount += 1;
      liveFeedLastTickAt = new Date().toISOString();
      liveFeedStatus = 'streaming';
      liveFeedLastError = '';
      await evaluatePriceAlerts();
      await evaluatePositionsOnBar();
      if (cfg.auto_trader_active && cfg.auto_data_mode === 'live_upstox_paper' && Date.now() - lastAutoStepMs >= 4000) {
        lastAutoStepMs = Date.now();
        await runAutoTraderStep(ownerId);
      }
      broadcast('live_tick', { ...getLiveFeedStatus(), ltps });
    }
  } catch (err) {
    liveFeedStatus = 'error';
    liveFeedLastError = (err as Error).message;
  } finally {
    liveFeedInFlight = false;
    if (liveFeedActive) {
      liveFeedTimer = setTimeout(() => {
        void runLiveFeedCycle();
      }, liveFeedIntervalMs);
    }
  }
}

export async function startLiveFeed(intervalMs?: number, userId?: number) {
  const uid = userId ?? (await resolveOwnerUserId());
  const cfg = await getRiskConfig(uid);
  if (typeof intervalMs === 'number' && Number.isFinite(intervalMs)) {
    liveFeedIntervalMs = Math.max(100, Math.min(10000, Math.round(intervalMs)));
  } else {
    liveFeedIntervalMs = cfg.live_feed_interval_ms || 1000;
  }
  if (liveFeedTimer) {
    clearTimeout(liveFeedTimer);
    liveFeedTimer = null;
  }
  liveFeedActive = true;
  liveFeedStatus = 'streaming';
  liveFeedLastError = '';
  await db
    .update(riskConfigs)
    .set({ liveFeedIntervalMs, updatedAt: new Date() })
    .where(eq(riskConfigs.userId, uid));
  broadcast('live_tick', getLiveFeedStatus());
  void runLiveFeedCycle();
  return getLiveFeedStatus();
}

export function stopLiveFeed() {
  liveFeedActive = false;
  if (liveFeedTimer) {
    clearTimeout(liveFeedTimer);
    liveFeedTimer = null;
  }
  liveFeedStatus = 'stopped';
  broadcast('live_tick', getLiveFeedStatus());
  return getLiveFeedStatus();
}

export async function getTodayNetStats(userId?: number) {
  const uid = userId ?? (await resolveOwnerUserId());
  const trades = await db
    .select({
      netPnl: paperTrades.netPnl,
      grossPnl: paperTrades.grossPnl,
      totalCharges: paperTrades.totalCharges,
      closedAt: paperTrades.closedAt,
    })
    .from(paperTrades)
    .where(eq(paperTrades.userId, uid))
    .orderBy(asc(paperTrades.id));

  const positions = await db.select().from(paperPositions).where(eq(paperPositions.userId, uid)).orderBy(asc(paperPositions.id));
  const cfg = await getRiskConfig(uid);
  const slippageBps = Number(cfg.paper_slippage_bps || 5);

  const realizedNet = trades.reduce((a, t) => a + Number(t.netPnl || 0), 0);
  const realizedGross = trades.reduce((a, t) => a + Number(t.grossPnl || 0), 0);
  const totalCharges = trades.reduce((a, t) => a + Number(t.totalCharges || 0), 0);

  let unrealizedNet = 0;
  let deployedMargin = 0;
  for (const p of positions) {
    const ltp = getLatestPrice(p.symbol);
    const ch = computeNseIntradayCharges(
      Number(p.entryPrice),
      ltp,
      Number(p.qty),
      p.direction as 'BUY' | 'SHORT',
      slippageBps
    );
    unrealizedNet += ch.net_pnl;
    deployedMargin += (Number(p.entryPrice) * Number(p.qty)) / Math.max(1, Number(p.leverage || 1));
  }

  let consecutiveLosses = 0;
  for (let i = trades.length - 1; i >= 0; i--) {
    if (trades[i].netPnl < 0) consecutiveLosses += 1;
    else break;
  }

  const wins = trades.filter((t) => t.netPnl > 0).length;

  return {
    realized_net: Math.round(realizedNet * 100) / 100,
    realized_gross: Math.round(realizedGross * 100) / 100,
    unrealized_net: Math.round(unrealizedNet * 100) / 100,
    total_mtm: Math.round((realizedNet + unrealizedNet) * 100) / 100,
    total_charges: Math.round(totalCharges * 100) / 100,
    open_positions_count: positions.length,
    closed_trades_count: trades.length,
    deployed_margin: Math.round(deployedMargin * 100) / 100,
    consecutive_losses: consecutiveLosses,
    win_count: wins,
    win_rate: trades.length ? Math.round((wins / trades.length) * 1000) / 10 : 0,
  };
}

export async function openPaperPosition(input: {
  userId?: number;
  symbol: string;
  direction: 'BUY' | 'SHORT';
  qty: number;
  leverage: number;
  stop_loss: number;
  target_price: number;
  trailing_trigger?: number;
  strategy_tag?: string;
  rationale?: string;
  mode?: 'live' | 'replay';
  entry_override?: number;
}) {
  const uid = input.userId ?? (await resolveOwnerUserId());
  const cfg = await getRiskConfig(uid);
  if (cfg.kill_switch_active) {
    throw new Error('Risk Kill Switch is active. Reset it in Risk Rules before opening paper positions.');
  }
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) {
    throw new Error('Daily Goal Lock is active because your net profit target was achieved. Unlock to trade further.');
  }
  const [openCountRow] = await db
    .select({ cnt: count() })
    .from(paperPositions)
    .where(eq(paperPositions.userId, uid));
  if (Number(openCountRow?.cnt ?? 0) >= Number(cfg.max_open_positions || 3)) {
    throw new Error(`Max open positions limit (${cfg.max_open_positions}) reached.`);
  }
  const inst = findInstrument(input.symbol);
  if (!inst) {
    throw new Error(`Unknown NSE symbol: ${input.symbol}`);
  }
  const [sectorRow] = await db
    .select({ cnt: count() })
    .from(paperPositions)
    .where(and(eq(paperPositions.userId, uid), eq(paperPositions.sector, inst.sector)));
  if (Number(sectorRow?.cnt ?? 0) >= Number(cfg.sector_cap || 2)) {
    throw new Error(`Sector exposure cap (${cfg.sector_cap}) reached for ${inst.sector}.`);
  }

  const baseEntry = input.entry_override && input.entry_override > 0 ? input.entry_override : getLatestPrice(inst.symbol);
  const slipFactor = Number(cfg.paper_slippage_bps || 5) / 10000;
  const filledEntry =
    input.direction === 'BUY'
      ? Math.round(baseEntry * (1 + slipFactor) * 100) / 100
      : Math.round(baseEntry * (1 - slipFactor) * 100) / 100;

  const qty = Math.max(1, Math.floor(Number(input.qty)));
  const leverage = Math.max(1, Math.min(5, Number(input.leverage || 5)));
  const mode = input.mode || (dataSourceLabel === 'upstox_live' ? 'live' : 'replay');
  const distToTarget = Math.abs(input.target_price - filledEntry);
  const trailingTrigger =
    input.trailing_trigger ||
    (input.direction === 'BUY' ? filledEntry + distToTarget * 0.55 : filledEntry - distToTarget * 0.55);

  const [inserted] = await db
    .insert(paperPositions)
    .values({
      userId: uid,
      symbol: inst.symbol,
      sector: inst.sector,
      direction: input.direction,
      qty,
      leverage,
      mode,
      entryPrice: filledEntry,
      currentPrice: filledEntry,
      stopLoss: Number(input.stop_loss),
      initialStopLoss: Number(input.stop_loss),
      targetPrice: Number(input.target_price),
      trailingTrigger: Math.round(trailingTrigger * 100) / 100,
      strategyTag: input.strategy_tag || 'Multi-Strategy',
      rationale: input.rationale || 'Manual bracket paper order.',
      openedAt: new Date(),
    })
    .returning();

  const msg = `PAPER ${input.direction} ${inst.symbol} x${qty} @ ₹${filledEntry.toFixed(2)} | Target ₹${Number(input.target_price).toFixed(2)} | SL ₹${Number(input.stop_loss).toFixed(2)} | Why: ${input.rationale || input.strategy_tag || 'Strategy entry'}`;
  await logDecision(input.direction, inst.symbol, filledEntry, msg, mode, uid);
  void sendTelegramAlert(msg, 'PAPER_ENTRY');
  broadcast('positions_updated', { action: 'open', id: inserted.id });

  return serializePosition(inserted);
}

export async function closePaperPosition(posId: number, exitPrice: number, exitReason: string, expectedUserId?: number) {
  const cond = expectedUserId
    ? and(eq(paperPositions.id, posId), eq(paperPositions.userId, expectedUserId))
    : eq(paperPositions.id, posId);
  const [pos] = await db.select().from(paperPositions).where(cond);
  if (!pos) throw new Error('Position not found');

  const uid = pos.userId;
  const cfg = await getRiskConfig(uid);
  const slippageBps = Number(cfg.paper_slippage_bps || 5);
  const direction = pos.direction as 'BUY' | 'SHORT';
  const ch = computeNseIntradayCharges(Number(pos.entryPrice), exitPrice, Number(pos.qty), direction, slippageBps);
  const now = new Date();

  await db.insert(paperTrades).values({
    userId: uid,
    symbol: pos.symbol,
    sector: pos.sector,
    direction,
    qty: pos.qty,
    leverage: pos.leverage,
    mode: pos.mode,
    entryPrice: Number(pos.entryPrice),
    exitPrice: Math.round(exitPrice * 100) / 100,
    stopLoss: Number(pos.stopLoss),
    targetPrice: Number(pos.targetPrice),
    grossPnl: ch.gross_pnl,
    totalCharges: ch.total_charges,
    brokerage: ch.brokerage,
    stt: ch.stt,
    exchangeTxn: ch.exchange_txn,
    sebi: ch.sebi,
    stampDuty: ch.stamp_duty,
    gst: ch.gst,
    slippage: ch.slippage,
    netPnl: ch.net_pnl,
    mfe: Number(pos.mfe || 0),
    mae: Number(pos.mae || 0),
    exitReason,
    strategyTag: pos.strategyTag,
    rationale: pos.rationale,
    openedAt: pos.openedAt,
    closedAt: now,
  });

  await db.delete(paperPositions).where(eq(paperPositions.id, posId));

  const summaryMsg = `${exitReason} ${pos.symbol} x${pos.qty} @ ₹${exitPrice.toFixed(2)} | Gross ₹${ch.gross_pnl.toFixed(2)} · Fees/Slip -₹${ch.total_charges.toFixed(2)} · Net ${ch.net_pnl >= 0 ? '+' : ''}₹${ch.net_pnl.toFixed(2)}`;
  await logDecision(exitReason, pos.symbol, exitPrice, summaryMsg, pos.mode, uid);
  void sendTelegramAlert(summaryMsg, 'PAPER_EXIT');

  // Evaluate post-trade circuit breakers & Daily Goal Lock
  const stats = await getTodayNetStats(uid);
  if (cfg.daily_goal_lock_enabled && stats.realized_net >= Number(cfg.daily_profit_goal || 100)) {
    await db
      .update(riskConfigs)
      .set({ dailyGoalLocked: true, autoTraderActive: false, updatedAt: now })
      .where(eq(riskConfigs.userId, uid));
    const lockMsg = `Daily Net Goal achieved (₹${stats.realized_net.toFixed(2)} / ₹${Number(cfg.daily_profit_goal).toFixed(2)}). Daily Goal Lock enabled to protect gains.`;
    await logDecision('DAILY_GOAL_LOCK', pos.symbol, exitPrice, lockMsg, pos.mode, uid);
    void sendTelegramAlert(lockMsg, 'GOAL_LOCK');
  } else if (stats.realized_net <= -Math.abs(Number(cfg.daily_max_loss || 250))) {
    await db
      .update(riskConfigs)
      .set({
        killSwitchActive: true,
        killSwitchReason: `Daily max loss hit (₹${stats.realized_net.toFixed(2)})`,
        autoTraderActive: false,
        updatedAt: now,
      })
      .where(eq(riskConfigs.userId, uid));
    const ksMsg = `Kill Switch engaged: Daily net loss reached ₹${stats.realized_net.toFixed(2)} (limit -₹${Math.abs(Number(cfg.daily_max_loss)).toFixed(2)}).`;
    await logDecision('KILL_SWITCH', '', exitPrice, ksMsg, pos.mode, uid);
    void sendTelegramAlert(ksMsg, 'KILL_SWITCH');
  } else if (stats.consecutive_losses >= Number(cfg.max_consecutive_losses || 2)) {
    await db
      .update(riskConfigs)
      .set({ autoTraderActive: false, updatedAt: now })
      .where(eq(riskConfigs.userId, uid));
    const cdMsg = `Auto-trader paused after ${stats.consecutive_losses} consecutive losses to prevent tilt trading.`;
    await logDecision('COOLDOWN_PAUSE', '', exitPrice, cdMsg, pos.mode, uid);
    void sendTelegramAlert(cdMsg, 'COOLDOWN');
  }

  broadcast('positions_updated', { action: 'close', symbol: pos.symbol, net_pnl: ch.net_pnl });
  return { ...ch, exit_reason: exitReason, symbol: pos.symbol };
}

export async function squareOffAllPositions(reason = 'MANUAL_SQUAREOFF_ALL', userId?: number) {
  const uid = userId ?? (await resolveOwnerUserId());
  const positions = await db
    .select({ id: paperPositions.id, symbol: paperPositions.symbol })
    .from(paperPositions)
    .where(eq(paperPositions.userId, uid));
  const results = [];
  for (const p of positions) {
    results.push(await closePaperPosition(p.id, getLatestPrice(p.symbol), reason, uid));
  }
  return results;
}

/** Evaluate open positions (MFE/MAE, breakeven lock, trailing SL, target/SL hits, 15:15 MIS square-off). */
export async function evaluatePositionsOnBar(barTime?: string) {
  const positions = await db.select().from(paperPositions);
  if (!positions.length) return;

  for (const p of positions) {
    const cfg = await getRiskConfig(p.userId);
    const slippageBps = Number(cfg.paper_slippage_bps || 5);
    const symbol = p.symbol;
    const candles = getVisibleCandles(symbol);
    const bar = candles[candles.length - 1];
    if (!bar) continue;

    const dir = p.direction as 'BUY' | 'SHORT';
    const isBuy = dir === 'BUY';
    const entry = Number(p.entryPrice);
    const qty = Number(p.qty);
    let sl = Number(p.stopLoss);
    const tp = Number(p.targetPrice);
    let beLocked = Boolean(p.breakevenLocked);
    let trailActive = Boolean(p.trailingActive);

    const fav = isBuy ? (bar.high - entry) * qty : (entry - bar.low) * qty;
    const adv = isBuy ? (bar.low - entry) * qty : (entry - bar.high) * qty;
    const mfe = Math.max(Number(p.mfe || 0), fav);
    const mae = Math.min(Number(p.mae || 0), adv);

    if (cfg.trailing_stop_enabled) {
      const beInfo = solveTargetForNetProfit(entry, qty, 2, dir, slippageBps);
      const trigger = Number(p.trailingTrigger);
      if (isBuy && bar.high >= trigger && !beLocked) {
        sl = Math.max(sl, beInfo.target_price);
        beLocked = true;
        trailActive = true;
        await logDecision(
          'BREAKEVEN_SHIFT',
          symbol,
          bar.high,
          `Price reached ₹${bar.high.toFixed(2)}. Moved SL to breakeven+fees ₹${sl.toFixed(2)} to protect trade from loss.`,
          p.mode,
          p.userId
        );
      } else if (!isBuy && bar.low <= trigger && !beLocked) {
        sl = Math.min(sl, beInfo.target_price);
        beLocked = true;
        trailActive = true;
        await logDecision(
          'BREAKEVEN_SHIFT',
          symbol,
          bar.low,
          `Price reached ₹${bar.low.toFixed(2)}. Moved SL to breakeven+fees ₹${sl.toFixed(2)} to protect trade from loss.`,
          p.mode,
          p.userId
        );
      } else if (trailActive) {
        const trailGap = Math.max(Math.abs(tp - entry) * 0.42, entry * 0.002);
        const candidate = isBuy
          ? Math.round((bar.high - trailGap) * 20) / 20
          : Math.round((bar.low + trailGap) * 20) / 20;
        if ((isBuy && candidate > sl + 0.1) || (!isBuy && candidate < sl - 0.1)) {
          sl = candidate;
          await logDecision(
            'TRAIL_SL',
            symbol,
            bar.close,
            `Trailing stop ratcheted to ₹${sl.toFixed(2)} as momentum extended.`,
            p.mode,
            p.userId
          );
        }
      }
    }

    await db
      .update(paperPositions)
      .set({
        currentPrice: bar.close,
        stopLoss: sl,
        breakevenLocked: beLocked,
        trailingActive: trailActive,
        mfe: Math.round(mfe * 100) / 100,
        mae: Math.round(mae * 100) / 100,
      })
      .where(eq(paperPositions.id, p.id));

    const waitForProfit = Boolean(cfg.only_sell_on_profit);
    if (isBuy) {
      if (!waitForProfit && bar.low <= sl) {
        await closePaperPosition(p.id, sl, beLocked ? 'TRAILING_SL' : 'STOP_LOSS', p.userId);
        continue;
      }
      if (bar.high >= tp) {
        await closePaperPosition(p.id, tp, 'TARGET_HIT', p.userId);
        continue;
      }
    } else {
      if (!waitForProfit && bar.high >= sl) {
        await closePaperPosition(p.id, sl, beLocked ? 'TRAILING_SL' : 'STOP_LOSS', p.userId);
        continue;
      }
      if (bar.low <= tp) {
        await closePaperPosition(p.id, tp, 'TARGET_HIT', p.userId);
        continue;
      }
    }

    if (cfg.enforce_mis_cutoff && (barTime || bar.time) >= '15:10') {
      await closePaperPosition(p.id, bar.close, 'MIS_SQUAREOFF_1515', p.userId);
    }
  }
}

/** Run autonomous goal-trader decision step using either user's Custom Python strategy, selected predefined strategies, or full confluence planner. */
export async function runAutoTraderStep(userId?: number) {
  const uid = userId ?? (await resolveOwnerUserId());
  const cfg = await getRiskConfig(uid);
  if (!cfg.auto_trader_active || cfg.kill_switch_active) return;
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) return;

  const openRows = await db
    .select({ symbol: paperPositions.symbol })
    .from(paperPositions)
    .where(eq(paperPositions.userId, uid));
  if (openRows.length >= Number(cfg.max_open_positions || 3)) return;

  const visible = getVisibleCandlesMap();
  const heldSymbols = new Set(openRows.map((r) => r.symbol));
  const modeLabel = dataSourceLabel === 'upstox_live' ? 'live' : 'replay';

  try {
    // 1. User-created & backtested Custom Python Strategy
    if (cfg.auto_strategy_source === 'custom_script' && cfg.auto_custom_strategy_id) {
      const [custom] = await db
        .select()
        .from(customStrategies)
        .where(and(eq(customStrategies.id, cfg.auto_custom_strategy_id), eq(customStrategies.userId, uid)));

      if (!custom) {
        await logDecision(
          'AUTO_ERROR',
          '',
          null,
          `Selected custom strategy (#${cfg.auto_custom_strategy_id}) not found. Auto-trader skipped.`,
          modeLabel,
          uid
        );
        return;
      }

      const trackedSet = new Set(
        cfg.tracked_symbols && cfg.tracked_symbols.length ? cfg.tracked_symbols : NSE_UNIVERSE.map((i) => i.symbol)
      );
      const targetInstruments = NSE_UNIVERSE.filter((i) => trackedSet.has(i.symbol)).map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      }));

      const customEval = await runPythonJson<{
        valid: boolean;
        errors?: string[];
        signals?: Array<{
          symbol: string;
          direction: 'BUY' | 'SHORT';
          entry_price: number;
          qty: number;
          stop_loss: number;
          target_price: number;
          trailing_trigger: number;
          reason: string;
        }>;
      }>('custom_runner.py', {
        mode: 'evaluate_latest',
        code: custom.code,
        instruments: targetInstruments,
        params: {
          capital: Number(cfg.capital_per_stock || 10000),
          leverage: Number(cfg.leverage || 5),
          slippage_bps: Number(cfg.paper_slippage_bps || 5),
        },
      });

      if (!customEval.valid) {
        await logDecision(
          'AUTO_ERROR',
          '',
          null,
          `Custom script "${custom.name}" failed: ${(customEval.errors || ['Validation error']).join('; ')}`,
          modeLabel,
          uid
        );
        return;
      }

      for (const sig of customEval.signals || []) {
        const sym = String(sig.symbol).toUpperCase();
        if (heldSymbols.has(sym)) continue;
        await openPaperPosition({
          userId: uid,
          symbol: sym,
          direction: sig.direction,
          qty: Number(sig.qty),
          leverage: Number(cfg.leverage || 5),
          stop_loss: Number(sig.stop_loss),
          target_price: Number(sig.target_price),
          trailing_trigger: Number(sig.trailing_trigger),
          strategy_tag: `Custom: ${custom.name}`,
          rationale: `[Custom Python · ${custom.name}] ${sig.reason}`,
          mode: modeLabel,
        });
        heldSymbols.add(sym);
        if (heldSymbols.size >= Number(cfg.max_open_positions || 3)) break;
      }
      return;
    }

    // 2. User-Selected Subset of Predefined Built-in Strategies OR Full Multi-Strategy Confluence
    let effectiveWeights = { ...cfg.strategy_weights };
    const selectedPredefined = Array.isArray(cfg.auto_builtin_strategies) ? cfg.auto_builtin_strategies : [];
    const usingSubset = cfg.auto_strategy_source === 'predefined_selected' && selectedPredefined.length > 0;
    if (usingSubset) {
      const enabledSet = new Set(selectedPredefined);
      effectiveWeights = Object.fromEntries(
        Object.entries(cfg.strategy_weights).map(([k, w]) => [k, enabledSet.has(k) ? Math.max(0.5, Number(w || 1)) : 0])
      );
    }

    const payload = {
      daily_profit_target: Math.max(1, Number(cfg.daily_profit_goal || 100)),
      risk_tier: String(cfg.risk_tier || 'balanced'),
      leverage: Number(cfg.leverage || 5),
      capital_limit: Number(cfg.capital_per_stock || 10000),
      slippage_bps: Number(cfg.paper_slippage_bps || 5),
      max_open_positions: Number(cfg.max_open_positions || 3),
      preferred_symbols: cfg.tracked_symbols && cfg.tracked_symbols.length ? cfg.tracked_symbols : [],
      strategy_weights: effectiveWeights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    };

    const planRes = await runPythonJson<{
      overall_regime: string;
      plans: Array<{ tier: string; recommended: boolean; legs: Array<Record<string, unknown>> }>;
    }>('goal_planner.py', payload);

    if (cfg.regime_filter_enabled && planRes.overall_regime === 'CHOPPY') {
      await logDecision(
        'SKIP',
        '',
        null,
        'Regime filter paused auto-entry: Nifty/universe is CHOPPY (low ADX). Waiting for clean trend.',
        modeLabel,
        uid
      );
      return;
    }

    const chosenPlan = planRes.plans.find((p) => p.recommended) || planRes.plans[1] || planRes.plans[0];
    if (!chosenPlan) return;

    const strategyTag = usingSubset
      ? `Predefined: ${selectedPredefined.map((s) => s.toUpperCase()).join('+')}`
      : `Auto ${chosenPlan.tier} Combo`;

    for (const leg of chosenPlan.legs) {
      const sym = String(leg.symbol);
      if (heldSymbols.has(sym)) continue;
      if (Number(leg.confidence || 0) < 42) {
        await logDecision(
          'SKIP',
          sym,
          Number(leg.entry_price),
          `Skipped ${sym}: confluence confidence ${leg.confidence}% below 42% auto-trade floor.`,
          modeLabel,
          uid
        );
        continue;
      }
      const reasons = Array.isArray(leg.strategy_reasons) ? leg.strategy_reasons.join(' ') : '';
      await openPaperPosition({
        userId: uid,
        symbol: sym,
        direction: String(leg.direction) as 'BUY' | 'SHORT',
        qty: Number(leg.qty),
        leverage: Number(leg.leverage || cfg.leverage || 5),
        stop_loss: Number(leg.stop_loss),
        target_price: Number(leg.target_price),
        trailing_trigger: Number(leg.trailing_trigger),
        strategy_tag: strategyTag,
        rationale: `${leg.agreeing_strategies}/${leg.total_strategies} strategies agreed (${leg.confidence}% conf). ${reasons}`.trim(),
        mode: modeLabel,
      });
      heldSymbols.add(sym);
      if (heldSymbols.size >= Number(cfg.max_open_positions || 3)) break;
    }
  } catch (err) {
    await logDecision(
      'AUTO_ERROR',
      '',
      null,
      `Auto-trader step error: ${(err as Error).message}`,
      modeLabel,
      uid
    );
  }
}

export async function evaluatePriceAlerts() {
  const alerts = await db
    .select()
    .from(priceAlerts)
    .where(and(eq(priceAlerts.active, true), eq(priceAlerts.triggered, false)));
  if (!alerts.length) return;
  const now = new Date();
  for (const a of alerts) {
    const sym = a.symbol;
    const candles = getVisibleCandles(sym);
    if (!candles.length) continue;
    const bar = candles[candles.length - 1];
    const open = candles[0].open;
    const chgPct = open > 0 ? ((bar.close - open) / open) * 100 : 0;
    const cond = a.conditionType;
    const thr = Number(a.threshold);

    let pv = 0;
    let vol = 0;
    for (const c of candles) {
      const v = Math.max(c.volume, 1);
      pv += ((c.high + c.low + c.close) / 3) * v;
      vol += v;
    }
    const vw = pv / Math.max(vol, 1);
    const prevClose = candles.length >= 2 ? candles[candles.length - 2].close : bar.open;

    let hit = false;
    let reason = '';
    if (cond === 'PRICE_ABOVE' && bar.high >= thr) {
      hit = true;
      reason = `${sym} crossed above ₹${thr.toFixed(2)} (hit ₹${bar.high.toFixed(2)})`;
    } else if (cond === 'PRICE_BELOW' && bar.low <= thr) {
      hit = true;
      reason = `${sym} dropped below ₹${thr.toFixed(2)} (hit ₹${bar.low.toFixed(2)})`;
    } else if (cond === 'VWAP_CROSS_UP' && prevClose <= vw && bar.close > vw) {
      hit = true;
      reason = `${sym} crossed above VWAP (₹${vw.toFixed(2)}) at ₹${bar.close.toFixed(2)}`;
    } else if (cond === 'VWAP_CROSS_DN' && prevClose >= vw && bar.close < vw) {
      hit = true;
      reason = `${sym} crossed below VWAP (₹${vw.toFixed(2)}) at ₹${bar.close.toFixed(2)}`;
    } else if (cond === 'DAY_CHANGE_PCT_UP' && chgPct >= thr) {
      hit = true;
      reason = `${sym} gained +${chgPct.toFixed(2)}% (alert threshold +${thr.toFixed(2)}%)`;
    }

    if (hit) {
      await db
        .update(priceAlerts)
        .set({ triggered: true, triggeredAt: now, triggeredPrice: bar.close })
        .where(eq(priceAlerts.id, a.id));
      const note = String(a.note || '').trim();
      const msg = `ALERT: ${reason}${note ? ` — ${note}` : ''}`;
      await logDecision('PRICE_ALERT', sym, bar.close, msg, dataSourceLabel === 'upstox_live' ? 'live' : 'replay', a.userId);
      void sendTelegramAlert(msg, 'PRICE_ALERT');
      broadcast('alerts_updated', { id: a.id, symbol: sym, price: bar.close });
    }
  }
}

export async function stepReplayForward(bars = 1, userId?: number) {
  const sample = sessionCandlesCache[NSE_UNIVERSE[0].symbol] || [];
  const next = Math.min(sample.length, replayCursor + bars);
  if (next === replayCursor) {
    stopReplay();
    return getReplayState();
  }
  replayCursor = next;
  const currentBar = sample[replayCursor - 1];
  await evaluatePriceAlerts();
  await evaluatePositionsOnBar(currentBar?.time);
  await runAutoTraderStep(userId);
  const state = getReplayState();
  broadcast('replay_tick', state);
  return state;
}

export function startReplay(speed?: number, userId?: number) {
  if (typeof speed === 'number' && speed >= 1 && speed <= 20) {
    replaySpeed = speed;
  }
  stopReplay();
  replayPlaying = true;
  const intervalMs = Math.max(250, Math.round(2000 / replaySpeed));
  replayTimer = setInterval(() => {
    void stepReplayForward(1, userId).then((st) => {
      if (st.cursor >= st.total_bars) {
        stopReplay();
      }
    });
  }, intervalMs);
  const st = getReplayState();
  broadcast('replay_tick', st);
  return st;
}

export function stopReplay() {
  if (replayTimer) {
    clearInterval(replayTimer);
    replayTimer = null;
  }
  replayPlaying = false;
  const st = getReplayState();
  broadcast('replay_tick', st);
  return st;
}

export function setReplaySpeed(speed: number) {
  replaySpeed = Math.max(1, Math.min(20, Math.round(speed)));
  if (replayPlaying) {
    return startReplay(replaySpeed);
  }
  return getReplayState();
}

export async function handleTelegramCommand(cmd: string, args: string): Promise<string> {
  const ownerId = await resolveOwnerUserId();
  const cfg = await getRiskConfig(ownerId);
  const stats = await getTodayNetStats(ownerId);
  switch (cmd) {
    case '/status':
      return [
        `ArthaPaper Status (PAPER_TRADING_ONLY=true)`,
        `Mode: ${dataSourceLabel === 'upstox_live' ? 'Upstox Live' : `Replay (${replayScenario})`}`,
        `Auto-Trader: ${cfg.auto_trader_active ? 'ARMED' : 'PAUSED'}`,
        `Daily Goal Lock: ${cfg.daily_goal_locked ? 'LOCKED' : 'OPEN'}`,
        `Kill Switch: ${cfg.kill_switch_active ? 'ACTIVE' : 'OFF'}`,
        `Open Positions: ${stats.open_positions_count}/${cfg.max_open_positions}`,
      ].join('\n');
    case '/pnl':
      return [
        `Daily P&L Summary`,
        `Goal: ₹${Number(cfg.daily_profit_goal).toFixed(2)}`,
        `Realized Net: ₹${stats.realized_net.toFixed(2)}`,
        `Unrealized Net: ₹${stats.unrealized_net.toFixed(2)}`,
        `Total MTM: ₹${stats.total_mtm.toFixed(2)}`,
        `Charges & Slip: ₹${stats.total_charges.toFixed(2)}`,
        `Win Rate: ${stats.win_rate}% (${stats.win_count}/${stats.closed_trades_count})`,
      ].join('\n');
    case '/positions': {
      const open = await db
        .select()
        .from(paperPositions)
        .where(eq(paperPositions.userId, ownerId));
      if (!open.length) return 'No open paper positions right now.';
      return open
        .map(
          (p) =>
            `${p.direction} ${p.symbol} x${p.qty} @ ₹${Number(p.entryPrice).toFixed(2)} -> ₹${Number(p.currentPrice).toFixed(2)} (SL ₹${Number(p.stopLoss).toFixed(2)} / TP ₹${Number(p.targetPrice).toFixed(2)})`
        )
        .join('\n');
    }
    case '/suggest': {
      const visible = getVisibleCandlesMap();
      const res = await runPythonJson<{ overall_regime: string; stocks: Array<Record<string, unknown>> }>(
        'intraday_scanner.py',
        {
          strategy_weights: cfg.strategy_weights,
          instruments: NSE_UNIVERSE.map((i) => ({
            symbol: i.symbol,
            name: i.name,
            sector: i.sector,
            candles: visible[i.symbol] || [],
          })),
        }
      );
      const top3 = res.stocks
        .slice(0, 3)
        .map((s) => `${s.action} ${s.symbol} @ ₹${s.ltp} (${s.confidence}% conf, SL ₹${s.suggested_sl}, TP ₹${s.suggested_target})`);
      return `Regime: ${res.overall_regime}\n` + top3.join('\n');
    }
    case '/goal': {
      const amt = Number(args);
      if (!Number.isFinite(amt) || amt < 20) return 'Usage: /goal <amount> (minimum ₹20)';
      await db
        .update(riskConfigs)
        .set({ dailyProfitGoal: amt, netTargetPerTrade: amt, dailyGoalLocked: false, updatedAt: new Date() })
        .where(eq(riskConfigs.userId, ownerId));
      await logDecision(
        'GOAL_UPDATED',
        '',
        null,
        `Daily net profit goal updated to ₹${amt} via Telegram.`,
        dataSourceLabel === 'upstox_live' ? 'live' : 'replay',
        ownerId
      );
      return `Updated Daily Net Profit Goal to ₹${amt.toFixed(2)}. Daily Goal Lock reset.`;
    }
    case '/pause':
      await db
        .update(riskConfigs)
        .set({ autoTraderActive: false, updatedAt: new Date() })
        .where(eq(riskConfigs.userId, ownerId));
      return 'Auto-Trader paused. Existing positions remain protected by SL/TP.';
    case '/auto':
    case '/resume':
      if (cfg.kill_switch_active) return 'Cannot resume: Kill Switch is active.';
      await db
        .update(riskConfigs)
        .set({ autoTraderActive: true, updatedAt: new Date() })
        .where(eq(riskConfigs.userId, ownerId));
      return 'Auto-Trader ARMED in PAPER_TRADING_ONLY mode.';
    case '/squareoff': {
      const closed = await squareOffAllPositions('TELEGRAM_SQUAREOFF', ownerId);
      const after = await getTodayNetStats(ownerId);
      return `Squared off ${closed.length} paper position(s). Realized Net today: ₹${after.realized_net.toFixed(2)}`;
    }
    default:
      return 'Commands: /status /pnl /positions /suggest /goal <amt> /pause /auto /squareoff';
  }
}
