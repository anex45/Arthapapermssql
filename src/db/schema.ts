import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID (or local:<username> for password accounts)
  username: text('username'),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull().default(''),
  passwordHash: text('password_hash').notNull().default(''),
  passwordSalt: text('password_salt').notNull().default(''),
  role: text('role').notNull().default('user'),
  replayUnlocked: boolean('replay_unlocked').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const revokedJtis = pgTable('revoked_jtis', {
  jti: text('jti').primaryKey(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
});

export const integrationState = pgTable('integration_state', {
  id: integer('id').primaryKey().default(1),
  upstoxUserId: text('upstox_user_id').notNull().default(''),
  upstoxTokenMasked: text('upstox_token_masked').notNull().default(''),
  upstoxTokenExp: text('upstox_token_exp').notNull().default(''),
  upstoxLastStatus: text('upstox_last_status').notNull().default('unverified'),
  upstoxLastChecked: text('upstox_last_checked').notNull().default(''),
  upstoxPendingOauthState: text('upstox_pending_oauth_state').notNull().default(''),
  telegramLastUpdateId: integer('telegram_last_update_id').notNull().default(0),
  telegramPollingActive: boolean('telegram_polling_active').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const telegramLogs = pgTable('telegram_logs', {
  id: serial('id').primaryKey(),
  direction: text('direction').notNull(),
  commandOrType: text('command_or_type').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userIntegrations = pgTable('user_integrations', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  upstoxAccessTokenEnc: text('upstox_access_token_enc').notNull().default(''),
  upstoxApiKeyEnc: text('upstox_api_key_enc').notNull().default(''),
  upstoxApiSecretEnc: text('upstox_api_secret_enc').notNull().default(''),
  upstoxRedirectUri: text('upstox_redirect_uri').notNull().default(''),
  upstoxTokenMasked: text('upstox_token_masked').notNull().default(''),
  upstoxTokenExp: text('upstox_token_exp').notNull().default(''),
  upstoxUserId: text('upstox_user_id').notNull().default(''),
  upstoxLastStatus: text('upstox_last_status').notNull().default('not_configured'),
  telegramBotTokenEnc: text('telegram_bot_token_enc').notNull().default(''),
  telegramChatIdEnc: text('telegram_chat_id_enc').notNull().default(''),
  telegramBotTokenMasked: text('telegram_bot_token_masked').notNull().default(''),
  telegramChatIdMasked: text('telegram_chat_id_masked').notNull().default(''),
  mssqlConnEnc: text('mssql_conn_enc').notNull().default(''),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const paperPositions = pgTable('paper_positions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  symbol: text('symbol').notNull(),
  sector: text('sector').notNull().default('NSE'),
  direction: text('direction').notNull(),
  qty: integer('qty').notNull(),
  leverage: doublePrecision('leverage').notNull().default(5),
  mode: text('mode').notNull().default('replay'),
  entryPrice: doublePrecision('entry_price').notNull(),
  currentPrice: doublePrecision('current_price').notNull(),
  stopLoss: doublePrecision('stop_loss').notNull(),
  initialStopLoss: doublePrecision('initial_stop_loss').notNull(),
  targetPrice: doublePrecision('target_price').notNull(),
  trailingTrigger: doublePrecision('trailing_trigger').notNull(),
  trailingActive: boolean('trailing_active').notNull().default(false),
  breakevenLocked: boolean('breakeven_locked').notNull().default(false),
  mfe: doublePrecision('mfe').notNull().default(0),
  mae: doublePrecision('mae').notNull().default(0),
  strategyTag: text('strategy_tag').notNull().default('Manual'),
  rationale: text('rationale').notNull().default(''),
  openedAt: timestamp('opened_at', { withTimezone: true }).defaultNow().notNull(),
});

export const paperTrades = pgTable('paper_trades', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  symbol: text('symbol').notNull(),
  sector: text('sector').notNull().default('NSE'),
  direction: text('direction').notNull(),
  qty: integer('qty').notNull(),
  leverage: doublePrecision('leverage').notNull().default(5),
  mode: text('mode').notNull().default('replay'),
  entryPrice: doublePrecision('entry_price').notNull(),
  exitPrice: doublePrecision('exit_price').notNull(),
  stopLoss: doublePrecision('stop_loss').notNull(),
  targetPrice: doublePrecision('target_price').notNull(),
  grossPnl: doublePrecision('gross_pnl').notNull(),
  totalCharges: doublePrecision('total_charges').notNull(),
  brokerage: doublePrecision('brokerage').notNull(),
  stt: doublePrecision('stt').notNull(),
  exchangeTxn: doublePrecision('exchange_txn').notNull(),
  sebi: doublePrecision('sebi').notNull(),
  stampDuty: doublePrecision('stamp_duty').notNull(),
  gst: doublePrecision('gst').notNull(),
  slippage: doublePrecision('slippage').notNull(),
  netPnl: doublePrecision('net_pnl').notNull(),
  mfe: doublePrecision('mfe').notNull().default(0),
  mae: doublePrecision('mae').notNull().default(0),
  exitReason: text('exit_reason').notNull(),
  strategyTag: text('strategy_tag').notNull().default('Manual'),
  rationale: text('rationale').notNull().default(''),
  openedAt: timestamp('opened_at', { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tradeTags = pgTable('trade_tags', {
  id: serial('id').primaryKey(),
  tradeId: integer('trade_id')
    .notNull()
    .references(() => paperTrades.id, { onDelete: 'cascade' }),
  tag: text('tag').notNull(),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const priceAlerts = pgTable('price_alerts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  symbol: text('symbol').notNull(),
  conditionType: text('condition_type').notNull(),
  threshold: doublePrecision('threshold').notNull(),
  note: text('note').notNull().default(''),
  active: boolean('active').notNull().default(true),
  triggered: boolean('triggered').notNull().default(false),
  triggeredAt: timestamp('triggered_at', { withTimezone: true }),
  triggeredPrice: doublePrecision('triggered_price'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const watchlists = pgTable('watchlists', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  symbolsJson: jsonb('symbols_json').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const playbookNotes = pgTable('playbook_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  category: text('category').notNull().default('Setup'),
  symbol: text('symbol').notNull().default(''),
  content: text('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const dailyRoutines = pgTable('daily_routines', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  phase: text('phase').notNull().default('Pre-Market'),
  title: text('title').notNull(),
  detail: text('detail').notNull().default(''),
  completed: boolean('completed').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const riskConfigs = pgTable('risk_configs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  capitalPerStock: doublePrecision('capital_per_stock').notNull().default(10000),
  netTargetPerTrade: doublePrecision('net_target_per_trade').notNull().default(100),
  dailyProfitGoal: doublePrecision('daily_profit_goal').notNull().default(100),
  dailyMaxLoss: doublePrecision('daily_max_loss').notNull().default(250),
  maxOpenPositions: integer('max_open_positions').notNull().default(3),
  paperSlippageBps: doublePrecision('paper_slippage_bps').notNull().default(5),
  maxConsecutiveLosses: integer('max_consecutive_losses').notNull().default(2),
  sectorCap: integer('sector_cap').notNull().default(2),
  leverage: doublePrecision('leverage').notNull().default(5),
  riskTier: text('risk_tier').notNull().default('balanced'),
  adxMinThreshold: doublePrecision('adx_min_threshold').notNull().default(20),
  dailyGoalLockEnabled: boolean('daily_goal_lock_enabled').notNull().default(true),
  trailingStopEnabled: boolean('trailing_stop_enabled').notNull().default(true),
  regimeFilterEnabled: boolean('regime_filter_enabled').notNull().default(true),
  killSwitchActive: boolean('kill_switch_active').notNull().default(false),
  killSwitchReason: text('kill_switch_reason').notNull().default(''),
  dailyGoalLocked: boolean('daily_goal_locked').notNull().default(false),
  autoTraderActive: boolean('auto_trader_active').notNull().default(false),
  autoTraderMode: text('auto_trader_mode').notNull().default('replay'),
  autoDataMode: text('auto_data_mode').notNull().default('replay_paper'),
  onlySellOnProfit: boolean('only_sell_on_profit').notNull().default(false),
  enforceMisCutoff: boolean('enforce_mis_cutoff').notNull().default(true),
  liveFeedIntervalMs: integer('live_feed_interval_ms').notNull().default(1000),
  autoStrategySource: text('auto_strategy_source').notNull().default('builtin_confluence'),
  autoBuiltinStrategies: jsonb('auto_builtin_strategies')
    .$type<string[]>()
    .notNull()
    .default(['vwap', 'orb', 'ema', 'rsi', 'rvol', 'mean_reversion']),
  autoCustomStrategyId: integer('auto_custom_strategy_id'),
  activePlanJson: text('active_plan_json').notNull().default(''),
  trackedSymbols: jsonb('tracked_symbols')
    .$type<string[]>()
    .notNull()
    .default(['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY']),
  strategyWeights: jsonb('strategy_weights')
    .$type<Record<string, number>>()
    .notNull()
    .default({ vwap: 1, orb: 1, ema: 1, rsi: 0.9, rvol: 0.85, mean_reversion: 0.5 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const decisionLogs = pgTable('decision_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  eventType: text('event_type').notNull(),
  symbol: text('symbol').notNull().default(''),
  price: doublePrecision('price'),
  reasoning: text('reasoning').notNull(),
  mode: text('mode').notNull().default('replay'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const strategyRuns = pgTable('strategy_runs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  runType: text('run_type').notNull(),
  symbol: text('symbol').notNull(),
  paramsJson: jsonb('params_json').$type<Record<string, unknown>>().notNull().default({}),
  summaryJson: jsonb('summary_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const customStrategies = pgTable('custom_strategies', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  symbolDefault: text('symbol_default').notNull().default('RELIANCE'),
  code: text('code').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  lastResultJson: jsonb('last_result_json').$type<Record<string, unknown> | null>(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  integration: one(userIntegrations, {
    fields: [users.id],
    references: [userIntegrations.userId],
  }),
  riskConfig: one(riskConfigs, {
    fields: [users.id],
    references: [riskConfigs.userId],
  }),
  positions: many(paperPositions),
  trades: many(paperTrades),
  alerts: many(priceAlerts),
  watchlists: many(watchlists),
  playbookNotes: many(playbookNotes),
  routines: many(dailyRoutines),
  decisions: many(decisionLogs),
  strategyRuns: many(strategyRuns),
  customStrategies: many(customStrategies),
}));
