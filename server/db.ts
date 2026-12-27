import { asc, count, eq } from 'drizzle-orm';
import { db, ensureMssqlReady, isMssqlConnected } from '../src/db/index.ts';
import {
  dailyRoutines,
  decisionLogs,
  integrationState,
  paperPositions,
  paperTrades,
  playbookNotes,
  priceAlerts,
  riskConfigs,
  strategyRuns,
  telegramLogs,
  users,
  watchlists,
} from '../src/db/schema.ts';

export { db };
export function getDbDisplayPath(): string {
  return isMssqlConnected()
    ? 'Microsoft SQL Server (MSSQL · dbo)'
    : 'In-Memory Fallback (set MSSQL_CONNECTION_STRING locally)';
}
const _mssqlConn = process.env['MSSQL_CONNECTION_STRING']?.trim() ?? '';
export const DB_DISPLAY_PATH = _mssqlConn
  ? 'Microsoft SQL Server (MSSQL · dbo)'
  : 'In-Memory Fallback (set MSSQL_CONNECTION_STRING locally)';

export const DEFAULT_TRACKED_SYMBOLS = ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY'];
export const DEFAULT_BUILTIN_STRATEGIES = ['vwap', 'orb', 'ema', 'rsi', 'rvol', 'mean_reversion'] as const;
export const DEFAULT_STRATEGY_WEIGHTS: Record<string, number> = {
  vwap: 1,
  orb: 1,
  ema: 1,
  rsi: 0.9,
  rvol: 0.85,
  mean_reversion: 0.5,
};

let cachedOwnerId: number | null = null;

export async function resolveOwnerUserId(): Promise<number> {
  if (cachedOwnerId !== null) return cachedOwnerId;
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'owner'))
    .orderBy(asc(users.id))
    .limit(1);
  if (owner) {
    cachedOwnerId = owner.id;
    return owner.id;
  }
  const [first] = await db
    .select({ id: users.id })
    .from(users)
    .orderBy(asc(users.id))
    .limit(1);
  if (first) {
    cachedOwnerId = first.id;
    return first.id;
  }
  return 1;
}

export function clearOwnerIdCache() {
  cachedOwnerId = null;
}

export async function ensureUserWorkspaceDefaults(userId: number) {
  const cap = Number(process.env.CAPITAL_PER_STOCK) || 10000;
  const target = Number(process.env.NET_TARGET_PER_TRADE) || 100;
  const maxOpen = Math.max(1, Math.min(10, Number(process.env.MAX_OPEN_POSITIONS) || 3));
  const slip = Number(process.env.PAPER_SLIPPAGE_BPS) || 5;

  await db
    .insert(riskConfigs)
    .values({
      userId,
      capitalPerStock: cap,
      netTargetPerTrade: target,
      dailyProfitGoal: target,
      dailyMaxLoss: 250,
      maxOpenPositions: maxOpen,
      paperSlippageBps: slip,
      trackedSymbols: DEFAULT_TRACKED_SYMBOLS,
      strategyWeights: DEFAULT_STRATEGY_WEIGHTS,
      updatedAt: new Date(),
    })
    .onConflictDoNothing({ target: riskConfigs.userId });

  const [wlAgg] = await db.select({ cnt: count() }).from(watchlists).where(eq(watchlists.userId, userId));
  if (Number(wlAgg?.cnt ?? 0) === 0) {
    const now = new Date();
    await db.insert(watchlists).values([
      {
        userId,
        name: 'Core Liquid Leaders',
        description: 'High-liquidity Nifty large-caps ideal for tight intraday spreads.',
        symbolsJson: ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY'],
        createdAt: now,
        updatedAt: now,
      },
      {
        userId,
        name: 'Banking & Momentum',
        description: 'Rate-sensitive leaders suited for ORB and VWAP breakout days.',
        symbolsJson: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'AXISBANK'],
        createdAt: now,
        updatedAt: now,
      },
      {
        userId,
        name: 'IT & Defensive Mix',
        description: 'Lower-correlation IT and FMCG pair to balance sector risk.',
        symbolsJson: ['INFY', 'TCS', 'ITC', 'HINDUNILVR'],
        createdAt: now,
        updatedAt: now,
      },
    ]);
  }

  const [rtAgg] = await db.select({ cnt: count() }).from(dailyRoutines).where(eq(dailyRoutines.userId, userId));
  if (Number(rtAgg?.cnt ?? 0) === 0) {
    const now = new Date();
    const defaults: Array<[string, string, string]> = [
      ['Pre-Market', 'Check Upstox token & data mode', 'Confirm live read-only sync or pick a replay scenario for practice.'],
      ['Pre-Market', 'Set daily net profit goal & max loss', 'Lock realistic target after NSE fees and verify Daily Goal Lock is enabled.'],
      ['Pre-Market', 'Review ADX regime & top watchlist', 'Avoid breakout entries in choppy low-ADX conditions.'],
      ['Live Session', 'Respect stop-loss & sector cap', 'Never widen stops or exceed max open positions on tilt.'],
      ['Live Session', 'Verify 3:15 PM MIS square-off', 'Ensure all intraday paper positions close cleanly before market close.'],
      ['Post-Market', 'Log one mistake & one lesson', 'Capture trade notes in Playbook and export CSV ledger if needed.'],
    ];
    await db.insert(dailyRoutines).values(
      defaults.map(([phase, title, detail], idx) => ({
        userId,
        phase,
        title,
        detail,
        completed: false,
        sortOrder: idx + 1,
        updatedAt: now,
      }))
    );
  }
}

export async function ensureSchemaTables() {
  // Connects to MSSQL (if configured and reachable) and creates all 16 dbo.* tables automatically
  await ensureMssqlReady();
}

export async function initDatabase() {
  await ensureSchemaTables();

  // Ensure singleton integration_state row exists
  await db
    .insert(integrationState)
    .values({ id: 1, updatedAt: new Date() })
    .onConflictDoNothing({ target: integrationState.id });

  const ownerId = await resolveOwnerUserId();
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.id, ownerId));
  if (owner) {
    await ensureUserWorkspaceDefaults(owner.id);
  }
}

export interface RiskConfigRecord {
  id: number;
  capital_per_stock: number;
  net_target_per_trade: number;
  daily_profit_goal: number;
  daily_max_loss: number;
  max_open_positions: number;
  paper_slippage_bps: number;
  max_consecutive_losses: number;
  sector_cap: number;
  leverage: number;
  risk_tier: string;
  adx_min_threshold: number;
  daily_goal_lock_enabled: boolean;
  trailing_stop_enabled: boolean;
  regime_filter_enabled: boolean;
  kill_switch_active: boolean;
  kill_switch_reason: string;
  daily_goal_locked: boolean;
  auto_trader_active: boolean;
  auto_trader_mode: string;
  auto_data_mode: 'replay_paper' | 'live_upstox_paper';
  only_sell_on_profit: boolean;
  enforce_mis_cutoff: boolean;
  live_feed_interval_ms: number;
  auto_strategy_source: 'builtin_confluence' | 'predefined_selected' | 'custom_script';
  auto_builtin_strategies: string[];
  auto_custom_strategy_id: number | null;
  tracked_symbols_json: string;
  tracked_symbols: string[];
  active_plan_json: string;
  strategy_weights_json: string;
  updated_at: string;
  strategy_weights: Record<string, number>;
  active_plan: Record<string, unknown> | null;
}

function serializeRiskConfig(row: typeof riskConfigs.$inferSelect): RiskConfigRecord {
  const tracked = Array.isArray(row.trackedSymbols) ? row.trackedSymbols.map((s) => String(s)) : DEFAULT_TRACKED_SYMBOLS;
  const builtinStrategies = Array.isArray(row.autoBuiltinStrategies) && row.autoBuiltinStrategies.length
    ? row.autoBuiltinStrategies.map((s) => String(s))
    : [...DEFAULT_BUILTIN_STRATEGIES];
  const rawSource = String(row.autoStrategySource ?? 'builtin_confluence');
  const autoStrategySource: RiskConfigRecord['auto_strategy_source'] =
    rawSource === 'custom_script'
      ? 'custom_script'
      : rawSource === 'predefined_selected'
      ? 'predefined_selected'
      : 'builtin_confluence';
  const weights =
    row.strategyWeights && typeof row.strategyWeights === 'object'
      ? (row.strategyWeights as Record<string, number>)
      : DEFAULT_STRATEGY_WEIGHTS;
  let activePlan: Record<string, unknown> | null = null;
  if (row.activePlanJson) {
    try {
      activePlan = JSON.parse(row.activePlanJson) as Record<string, unknown>;
    } catch {
      activePlan = null;
    }
  }
  return {
    id: row.id,
    capital_per_stock: Number(row.capitalPerStock ?? 10000),
    net_target_per_trade: Number(row.netTargetPerTrade ?? 100),
    daily_profit_goal: Number(row.dailyProfitGoal ?? 100),
    daily_max_loss: Number(row.dailyMaxLoss ?? 250),
    max_open_positions: Number(row.maxOpenPositions ?? 3),
    paper_slippage_bps: Number(row.paperSlippageBps ?? 5),
    max_consecutive_losses: Number(row.maxConsecutiveLosses ?? 2),
    sector_cap: Number(row.sectorCap ?? 2),
    leverage: Number(row.leverage ?? 5),
    risk_tier: String(row.riskTier ?? 'balanced'),
    adx_min_threshold: Number(row.adxMinThreshold ?? 20),
    daily_goal_lock_enabled: Boolean(row.dailyGoalLockEnabled),
    trailing_stop_enabled: Boolean(row.trailingStopEnabled),
    regime_filter_enabled: Boolean(row.regimeFilterEnabled),
    kill_switch_active: Boolean(row.killSwitchActive),
    kill_switch_reason: String(row.killSwitchReason ?? ''),
    daily_goal_locked: Boolean(row.dailyGoalLocked),
    auto_trader_active: Boolean(row.autoTraderActive),
    auto_trader_mode: String(row.autoTraderMode ?? 'replay'),
    auto_data_mode: row.autoDataMode === 'live_upstox_paper' ? 'live_upstox_paper' : 'replay_paper',
    only_sell_on_profit: Boolean(row.onlySellOnProfit),
    enforce_mis_cutoff: row.enforceMisCutoff === undefined ? true : Boolean(row.enforceMisCutoff),
    live_feed_interval_ms: Math.max(100, Math.min(10000, Number(row.liveFeedIntervalMs ?? 1000))),
    auto_strategy_source: autoStrategySource,
    auto_builtin_strategies: builtinStrategies,
    auto_custom_strategy_id: row.autoCustomStrategyId !== null && row.autoCustomStrategyId !== undefined ? Number(row.autoCustomStrategyId) : null,
    tracked_symbols_json: JSON.stringify(tracked),
    tracked_symbols: tracked,
    active_plan_json: String(row.activePlanJson ?? ''),
    strategy_weights_json: JSON.stringify(weights),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt ?? ''),
    strategy_weights: weights,
    active_plan: activePlan,
  };
}

export async function getRiskConfig(userId?: number): Promise<RiskConfigRecord> {
  const uid = userId ?? (await resolveOwnerUserId());
  let [row] = await db.select().from(riskConfigs).where(eq(riskConfigs.userId, uid));
  if (!row) {
    const cap = Number(process.env.CAPITAL_PER_STOCK) || 10000;
    const target = Number(process.env.NET_TARGET_PER_TRADE) || 100;
    const maxOpen = Math.max(1, Math.min(10, Number(process.env.MAX_OPEN_POSITIONS) || 3));
    const slip = Number(process.env.PAPER_SLIPPAGE_BPS) || 5;
    await db
      .insert(riskConfigs)
      .values({
        userId: uid,
        capitalPerStock: cap,
        netTargetPerTrade: target,
        dailyProfitGoal: target,
        dailyMaxLoss: 250,
        maxOpenPositions: maxOpen,
        paperSlippageBps: slip,
        trackedSymbols: DEFAULT_TRACKED_SYMBOLS,
        strategyWeights: DEFAULT_STRATEGY_WEIGHTS,
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: riskConfigs.userId });
    [row] = await db.select().from(riskConfigs).where(eq(riskConfigs.userId, uid));
  }
  return serializeRiskConfig(row);
}

export function serializePosition(row: typeof paperPositions.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    symbol: row.symbol,
    sector: row.sector,
    direction: row.direction,
    qty: row.qty,
    leverage: row.leverage,
    mode: row.mode,
    entry_price: row.entryPrice,
    current_price: row.currentPrice,
    stop_loss: row.stopLoss,
    initial_stop_loss: row.initialStopLoss,
    target_price: row.targetPrice,
    trailing_trigger: row.trailingTrigger,
    trailing_active: row.trailingActive ? 1 : 0,
    breakeven_locked: row.breakevenLocked ? 1 : 0,
    mfe: row.mfe,
    mae: row.mae,
    strategy_tag: row.strategyTag,
    rationale: row.rationale,
    opened_at: row.openedAt instanceof Date ? row.openedAt.toISOString() : String(row.openedAt),
  };
}

export function serializeTrade(row: typeof paperTrades.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    symbol: row.symbol,
    sector: row.sector,
    direction: row.direction,
    qty: row.qty,
    leverage: row.leverage,
    mode: row.mode,
    entry_price: row.entryPrice,
    exit_price: row.exitPrice,
    stop_loss: row.stopLoss,
    target_price: row.targetPrice,
    gross_pnl: row.grossPnl,
    total_charges: row.totalCharges,
    brokerage: row.brokerage,
    stt: row.stt,
    exchange_txn: row.exchangeTxn,
    sebi: row.sebi,
    stamp_duty: row.stampDuty,
    gst: row.gst,
    slippage: row.slippage,
    net_pnl: row.netPnl,
    mfe: row.mfe,
    mae: row.mae,
    exit_reason: row.exitReason,
    strategy_tag: row.strategyTag,
    rationale: row.rationale,
    opened_at: row.openedAt instanceof Date ? row.openedAt.toISOString() : String(row.openedAt),
    closed_at: row.closedAt instanceof Date ? row.closedAt.toISOString() : String(row.closedAt),
  };
}

export function serializeDecision(row: typeof decisionLogs.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    event_type: row.eventType,
    symbol: row.symbol,
    price: row.price,
    reasoning: row.reasoning,
    mode: row.mode,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export function serializeStrategyRun(row: typeof strategyRuns.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    run_type: row.runType,
    symbol: row.symbol,
    params_json: JSON.stringify(row.paramsJson ?? {}),
    summary_json: JSON.stringify(row.summaryJson ?? {}),
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export function serializeAlert(row: typeof priceAlerts.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    symbol: row.symbol,
    condition_type: row.conditionType,
    threshold: row.threshold,
    note: row.note,
    active: row.active ? 1 : 0,
    triggered: row.triggered ? 1 : 0,
    triggered_at: row.triggeredAt instanceof Date ? row.triggeredAt.toISOString() : '',
    triggered_price: row.triggeredPrice ?? null,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export function serializePlaybookNote(row: typeof playbookNotes.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    title: row.title,
    category: row.category,
    symbol: row.symbol,
    content: row.content,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

export function serializeRoutine(row: typeof dailyRoutines.$inferSelect) {
  return {
    id: row.id,
    user_id: row.userId,
    phase: row.phase,
    title: row.title,
    detail: row.detail,
    completed: row.completed ? 1 : 0,
    sort_order: row.sortOrder,
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

export function serializeTelegramLog(row: typeof telegramLogs.$inferSelect) {
  return {
    id: row.id,
    direction: row.direction,
    command_or_type: row.commandOrType,
    message: row.message,
    status: row.status,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export async function logDecision(
  eventType: string,
  symbol: string,
  price: number | null,
  reasoning: string,
  mode = 'replay',
  userId?: number
) {
  try {
    const uid = userId ?? (await resolveOwnerUserId());
    await db.insert(decisionLogs).values({
      userId: uid,
      eventType,
      symbol,
      price,
      reasoning,
      mode,
      createdAt: new Date(),
    });
  } catch (err) {
    console.error('Failed to write decision log to MSSQL:', err);
  }
}

export async function logTelegram(direction: 'IN' | 'OUT', commandOrType: string, message: string, status: string) {
  try {
    await db.insert(telegramLogs).values({
      direction,
      commandOrType,
      message: message.slice(0, 1000),
      status,
      createdAt: new Date(),
    });
  } catch (err) {
    console.error('Failed to write telegram log to MSSQL:', err);
  }
}
