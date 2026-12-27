var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server.ts
import "dotenv/config";
import express from "express";
import path5 from "path";

// server/db.ts
import { asc, count, eq } from "drizzle-orm";

// src/db/index.ts
import { getTableColumns, isTable } from "drizzle-orm";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  customStrategies: () => customStrategies,
  dailyRoutines: () => dailyRoutines,
  decisionLogs: () => decisionLogs,
  integrationState: () => integrationState,
  paperPositions: () => paperPositions,
  paperTrades: () => paperTrades,
  playbookNotes: () => playbookNotes,
  priceAlerts: () => priceAlerts,
  revokedJtis: () => revokedJtis,
  riskConfigs: () => riskConfigs,
  strategyRuns: () => strategyRuns,
  telegramLogs: () => telegramLogs,
  tradeTags: () => tradeTags,
  userIntegrations: () => userIntegrations,
  users: () => users,
  usersRelations: () => usersRelations,
  watchlists: () => watchlists
});
import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  // Unique account identifier (local:<username>)
  username: text("username"),
  email: text("email").notNull().default(""),
  displayName: text("display_name").notNull().default(""),
  passwordHash: text("password_hash").notNull().default(""),
  passwordSalt: text("password_salt").notNull().default(""),
  role: text("role").notNull().default("user"),
  replayUnlocked: boolean("replay_unlocked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var revokedJtis = pgTable("revoked_jtis", {
  jti: text("jti").primaryKey(),
  expiresAt: bigint("expires_at", { mode: "number" }).notNull()
});
var integrationState = pgTable("integration_state", {
  id: integer("id").primaryKey().default(1),
  upstoxUserId: text("upstox_user_id").notNull().default(""),
  upstoxTokenMasked: text("upstox_token_masked").notNull().default(""),
  upstoxTokenExp: text("upstox_token_exp").notNull().default(""),
  upstoxLastStatus: text("upstox_last_status").notNull().default("unverified"),
  upstoxLastChecked: text("upstox_last_checked").notNull().default(""),
  upstoxPendingOauthState: text("upstox_pending_oauth_state").notNull().default(""),
  telegramLastUpdateId: integer("telegram_last_update_id").notNull().default(0),
  telegramPollingActive: boolean("telegram_polling_active").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var telegramLogs = pgTable("telegram_logs", {
  id: serial("id").primaryKey(),
  direction: text("direction").notNull(),
  commandOrType: text("command_or_type").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});
var userIntegrations = pgTable("user_integrations", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  upstoxAccessTokenEnc: text("upstox_access_token_enc").notNull().default(""),
  upstoxApiKeyEnc: text("upstox_api_key_enc").notNull().default(""),
  upstoxApiSecretEnc: text("upstox_api_secret_enc").notNull().default(""),
  upstoxRedirectUri: text("upstox_redirect_uri").notNull().default(""),
  upstoxTokenMasked: text("upstox_token_masked").notNull().default(""),
  upstoxTokenExp: text("upstox_token_exp").notNull().default(""),
  upstoxUserId: text("upstox_user_id").notNull().default(""),
  upstoxLastStatus: text("upstox_last_status").notNull().default("not_configured"),
  telegramBotTokenEnc: text("telegram_bot_token_enc").notNull().default(""),
  telegramChatIdEnc: text("telegram_chat_id_enc").notNull().default(""),
  telegramBotTokenMasked: text("telegram_bot_token_masked").notNull().default(""),
  telegramChatIdMasked: text("telegram_chat_id_masked").notNull().default(""),
  mssqlConnEnc: text("mssql_conn_enc").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var paperPositions = pgTable("paper_positions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  sector: text("sector").notNull().default("NSE"),
  direction: text("direction").notNull(),
  qty: integer("qty").notNull(),
  leverage: doublePrecision("leverage").notNull().default(5),
  mode: text("mode").notNull().default("replay"),
  entryPrice: doublePrecision("entry_price").notNull(),
  currentPrice: doublePrecision("current_price").notNull(),
  stopLoss: doublePrecision("stop_loss").notNull(),
  initialStopLoss: doublePrecision("initial_stop_loss").notNull(),
  targetPrice: doublePrecision("target_price").notNull(),
  trailingTrigger: doublePrecision("trailing_trigger").notNull(),
  trailingActive: boolean("trailing_active").notNull().default(false),
  breakevenLocked: boolean("breakeven_locked").notNull().default(false),
  mfe: doublePrecision("mfe").notNull().default(0),
  mae: doublePrecision("mae").notNull().default(0),
  strategyTag: text("strategy_tag").notNull().default("Manual"),
  rationale: text("rationale").notNull().default(""),
  openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull()
});
var paperTrades = pgTable("paper_trades", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  sector: text("sector").notNull().default("NSE"),
  direction: text("direction").notNull(),
  qty: integer("qty").notNull(),
  leverage: doublePrecision("leverage").notNull().default(5),
  mode: text("mode").notNull().default("replay"),
  entryPrice: doublePrecision("entry_price").notNull(),
  exitPrice: doublePrecision("exit_price").notNull(),
  stopLoss: doublePrecision("stop_loss").notNull(),
  targetPrice: doublePrecision("target_price").notNull(),
  grossPnl: doublePrecision("gross_pnl").notNull(),
  totalCharges: doublePrecision("total_charges").notNull(),
  brokerage: doublePrecision("brokerage").notNull(),
  stt: doublePrecision("stt").notNull(),
  exchangeTxn: doublePrecision("exchange_txn").notNull(),
  sebi: doublePrecision("sebi").notNull(),
  stampDuty: doublePrecision("stamp_duty").notNull(),
  gst: doublePrecision("gst").notNull(),
  slippage: doublePrecision("slippage").notNull(),
  netPnl: doublePrecision("net_pnl").notNull(),
  mfe: doublePrecision("mfe").notNull().default(0),
  mae: doublePrecision("mae").notNull().default(0),
  exitReason: text("exit_reason").notNull(),
  strategyTag: text("strategy_tag").notNull().default("Manual"),
  rationale: text("rationale").notNull().default(""),
  openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }).defaultNow().notNull()
});
var tradeTags = pgTable("trade_tags", {
  id: serial("id").primaryKey(),
  tradeId: integer("trade_id").notNull().references(() => paperTrades.id, { onDelete: "cascade" }),
  tag: text("tag").notNull(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});
var priceAlerts = pgTable("price_alerts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),
  conditionType: text("condition_type").notNull(),
  threshold: doublePrecision("threshold").notNull(),
  note: text("note").notNull().default(""),
  active: boolean("active").notNull().default(true),
  triggered: boolean("triggered").notNull().default(false),
  triggeredAt: timestamp("triggered_at", { withTimezone: true }),
  triggeredPrice: doublePrecision("triggered_price"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});
var watchlists = pgTable("watchlists", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  symbolsJson: jsonb("symbols_json").$type().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var playbookNotes = pgTable("playbook_notes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("Setup"),
  symbol: text("symbol").notNull().default(""),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var dailyRoutines = pgTable("daily_routines", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  phase: text("phase").notNull().default("Pre-Market"),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  completed: boolean("completed").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var riskConfigs = pgTable("risk_configs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  capitalPerStock: doublePrecision("capital_per_stock").notNull().default(1e4),
  netTargetPerTrade: doublePrecision("net_target_per_trade").notNull().default(100),
  dailyProfitGoal: doublePrecision("daily_profit_goal").notNull().default(100),
  dailyMaxLoss: doublePrecision("daily_max_loss").notNull().default(250),
  maxOpenPositions: integer("max_open_positions").notNull().default(3),
  paperSlippageBps: doublePrecision("paper_slippage_bps").notNull().default(5),
  maxConsecutiveLosses: integer("max_consecutive_losses").notNull().default(2),
  sectorCap: integer("sector_cap").notNull().default(2),
  leverage: doublePrecision("leverage").notNull().default(5),
  riskTier: text("risk_tier").notNull().default("balanced"),
  adxMinThreshold: doublePrecision("adx_min_threshold").notNull().default(20),
  dailyGoalLockEnabled: boolean("daily_goal_lock_enabled").notNull().default(true),
  trailingStopEnabled: boolean("trailing_stop_enabled").notNull().default(true),
  regimeFilterEnabled: boolean("regime_filter_enabled").notNull().default(true),
  killSwitchActive: boolean("kill_switch_active").notNull().default(false),
  killSwitchReason: text("kill_switch_reason").notNull().default(""),
  dailyGoalLocked: boolean("daily_goal_locked").notNull().default(false),
  autoTraderActive: boolean("auto_trader_active").notNull().default(false),
  autoTraderMode: text("auto_trader_mode").notNull().default("replay"),
  autoDataMode: text("auto_data_mode").notNull().default("replay_paper"),
  onlySellOnProfit: boolean("only_sell_on_profit").notNull().default(false),
  enforceMisCutoff: boolean("enforce_mis_cutoff").notNull().default(true),
  liveFeedIntervalMs: integer("live_feed_interval_ms").notNull().default(1e3),
  autoStrategySource: text("auto_strategy_source").notNull().default("builtin_confluence"),
  autoBuiltinStrategies: jsonb("auto_builtin_strategies").$type().notNull().default(["vwap", "orb", "ema", "rsi", "rvol", "mean_reversion"]),
  autoCustomStrategyId: integer("auto_custom_strategy_id"),
  activePlanJson: text("active_plan_json").notNull().default(""),
  trackedSymbols: jsonb("tracked_symbols").$type().notNull().default(["RELIANCE", "HDFCBANK", "ICICIBANK", "INFY"]),
  strategyWeights: jsonb("strategy_weights").$type().notNull().default({ vwap: 1, orb: 1, ema: 1, rsi: 0.9, rvol: 0.85, mean_reversion: 0.5 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var decisionLogs = pgTable("decision_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  symbol: text("symbol").notNull().default(""),
  price: doublePrecision("price"),
  reasoning: text("reasoning").notNull(),
  mode: text("mode").notNull().default("replay"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});
var strategyRuns = pgTable("strategy_runs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  runType: text("run_type").notNull(),
  symbol: text("symbol").notNull(),
  paramsJson: jsonb("params_json").$type().notNull().default({}),
  summaryJson: jsonb("summary_json").$type().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});
var customStrategies = pgTable("custom_strategies", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  symbolDefault: text("symbol_default").notNull().default("RELIANCE"),
  code: text("code").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  lastResultJson: jsonb("last_result_json").$type(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull()
});
var usersRelations = relations(users, ({ one, many }) => ({
  integration: one(userIntegrations, {
    fields: [users.id],
    references: [userIntegrations.userId]
  }),
  riskConfig: one(riskConfigs, {
    fields: [users.id],
    references: [riskConfigs.userId]
  }),
  positions: many(paperPositions),
  trades: many(paperTrades),
  alerts: many(priceAlerts),
  watchlists: many(watchlists),
  playbookNotes: many(playbookNotes),
  routines: many(dailyRoutines),
  decisions: many(decisionLogs),
  strategyRuns: many(strategyRuns),
  customStrategies: many(customStrategies)
}));

// src/db/index.ts
var TABLE_REGISTRY = /* @__PURE__ */ new Map();
for (const value of Object.values(schema_exports)) {
  if (!isTable(value)) continue;
  const sqlTableName = value[Symbol.for("drizzle:Name")];
  if (!sqlTableName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(sqlTableName)) continue;
  const cols = getTableColumns(value);
  const bySqlName = /* @__PURE__ */ new Map();
  const byJsName = /* @__PURE__ */ new Map();
  const primaryCols = [];
  const uniqueCols = [];
  for (const [jsName, col] of Object.entries(cols)) {
    const colRec = col;
    const sqlName = colRec.name;
    if (!sqlName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(sqlName)) continue;
    const meta = {
      sqlName,
      jsName,
      isJson: colRec.columnType === "PgJsonb" || colRec.dataType === "json",
      isBool: colRec.columnType === "PgBoolean" || colRec.dataType === "boolean",
      isDate: colRec.columnType === "PgTimestamp" || colRec.dataType === "date",
      isBigInt: colRec.columnType === "PgBigInt53" || colRec.columnType === "PgBigInt64",
      isPrimary: Boolean(colRec.primary),
      isUnique: Boolean(colRec.isUnique),
      hasDefault: Boolean(colRec.hasDefault),
      defaultVal: colRec.default
    };
    bySqlName.set(sqlName, meta);
    byJsName.set(jsName, meta);
    if (meta.isPrimary) primaryCols.push(meta);
    if (meta.isUnique) uniqueCols.push(meta);
  }
  TABLE_REGISTRY.set(sqlTableName, { sqlName: sqlTableName, bySqlName, byJsName, primaryCols, uniqueCols });
}
function getTableName(target) {
  if (typeof target === "string") return target;
  if (target && typeof target === "object") {
    const rec = target;
    const name = rec[Symbol.for("drizzle:Name")];
    if (typeof name === "string") return name;
  }
  return "";
}
function assertTableMeta(target) {
  const name = getTableName(target);
  const meta = TABLE_REGISTRY.get(name);
  if (!meta) {
    throw new Error(`Unknown database table: ${name || "(empty)"}`);
  }
  return meta;
}
function assertSqlCol(table, colName) {
  const meta = table.bySqlName.get(colName) || table.byJsName.get(colName);
  if (!meta) {
    throw new Error(`Unknown column "${colName}" on table "${table.sqlName}"`);
  }
  return meta;
}
function quoteId(ident) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident)) {
    throw new Error(`Invalid SQL identifier: ${ident}`);
  }
  return `[${ident}]`;
}
function parseMssqlConfig(connStr) {
  const trimmed = connStr.trim();
  if (/^mssql:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const kv = /* @__PURE__ */ new Map();
  for (const part of trimmed.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key) kv.set(key, val);
  }
  let serverRaw = kv.get("server") || kv.get("data source") || kv.get("address") || kv.get("addr") || "";
  serverRaw = serverRaw.replace(/^tcp:/i, "");
  let server = serverRaw;
  let port;
  let instanceName;
  if (serverRaw.includes(",")) {
    const [hostPart, portPart] = serverRaw.split(",");
    server = hostPart.trim();
    const parsed = Number(portPart?.trim());
    if (Number.isFinite(parsed) && parsed > 0) port = parsed;
  } else if (serverRaw.includes("\\")) {
    const [hostPart, instPart] = serverRaw.split("\\");
    server = hostPart.trim() || "localhost";
    instanceName = instPart?.trim() || void 0;
  }
  const database = kv.get("database") || kv.get("initial catalog") || "";
  const user = kv.get("user id") || kv.get("uid") || kv.get("user") || "";
  const password = kv.get("password") || kv.get("pwd") || "";
  const encryptRaw = (kv.get("encrypt") || "").toLowerCase();
  const trustRaw = (kv.get("trustservercertificate") || "").toLowerCase();
  const encrypt = encryptRaw === "false" || encryptRaw === "no" ? false : true;
  const trustServerCertificate = trustRaw === "true" || trustRaw === "yes";
  const options = {
    encrypt,
    trustServerCertificate
  };
  if (trustServerCertificate) {
    options["rejectUnauthorized"] = false;
  }
  if (instanceName) {
    options["instanceName"] = instanceName;
  }
  const cfg = {
    server: server || "localhost",
    database,
    options,
    connectionTimeout: 5e3,
    requestTimeout: 1e4,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 15e3
    }
  };
  if (port !== void 0) cfg["port"] = port;
  if (user) cfg["user"] = user;
  if (password) cfg["password"] = password;
  return cfg;
}
var MSSQL_TABLE_DDL = [
  `IF OBJECT_ID('dbo.users', 'U') IS NULL CREATE TABLE dbo.users (
    id INT IDENTITY(1,1) PRIMARY KEY,
    uid NVARCHAR(128) NOT NULL UNIQUE,
    username NVARCHAR(100) NULL,
    email NVARCHAR(255) NOT NULL DEFAULT '',
    display_name NVARCHAR(255) NOT NULL DEFAULT '',
    password_hash NVARCHAR(255) NOT NULL DEFAULT '',
    password_salt NVARCHAR(255) NOT NULL DEFAULT '',
    role NVARCHAR(50) NOT NULL DEFAULT 'user',
    replay_unlocked BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.revoked_jtis', 'U') IS NULL CREATE TABLE dbo.revoked_jtis (
    jti NVARCHAR(128) PRIMARY KEY,
    expires_at BIGINT NOT NULL
  )`,
  `IF OBJECT_ID('dbo.integration_state', 'U') IS NULL BEGIN
    CREATE TABLE dbo.integration_state (
      id INT PRIMARY KEY DEFAULT 1,
      upstox_user_id NVARCHAR(100) NOT NULL DEFAULT '',
      upstox_token_masked NVARCHAR(255) NOT NULL DEFAULT '',
      upstox_token_exp NVARCHAR(100) NOT NULL DEFAULT '',
      upstox_last_status NVARCHAR(50) NOT NULL DEFAULT 'unverified',
      upstox_last_checked NVARCHAR(100) NOT NULL DEFAULT '',
      upstox_pending_oauth_state NVARCHAR(255) NOT NULL DEFAULT '',
      telegram_last_update_id INT NOT NULL DEFAULT 0,
      telegram_polling_active BIT NOT NULL DEFAULT 0,
      updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
    INSERT INTO dbo.integration_state (id, updated_at) VALUES (1, SYSUTCDATETIME());
  END`,
  `IF OBJECT_ID('dbo.telegram_logs', 'U') IS NULL CREATE TABLE dbo.telegram_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    direction NVARCHAR(10) NOT NULL,
    command_or_type NVARCHAR(50) NOT NULL,
    message NVARCHAR(MAX) NOT NULL,
    status NVARCHAR(50) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.user_integrations', 'U') IS NULL CREATE TABLE dbo.user_integrations (
    user_id INT PRIMARY KEY FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    upstox_access_token_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    upstox_api_key_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    upstox_api_secret_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    upstox_redirect_uri NVARCHAR(500) NOT NULL DEFAULT '',
    upstox_token_masked NVARCHAR(255) NOT NULL DEFAULT '',
    upstox_token_exp NVARCHAR(100) NOT NULL DEFAULT '',
    upstox_user_id NVARCHAR(100) NOT NULL DEFAULT '',
    upstox_last_status NVARCHAR(50) NOT NULL DEFAULT 'not_configured',
    telegram_bot_token_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    telegram_chat_id_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    telegram_bot_token_masked NVARCHAR(255) NOT NULL DEFAULT '',
    telegram_chat_id_masked NVARCHAR(255) NOT NULL DEFAULT '',
    mssql_conn_enc NVARCHAR(MAX) NOT NULL DEFAULT '',
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.paper_positions', 'U') IS NULL CREATE TABLE dbo.paper_positions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    symbol NVARCHAR(50) NOT NULL,
    sector NVARCHAR(50) NOT NULL DEFAULT 'NSE',
    direction NVARCHAR(10) NOT NULL,
    qty INT NOT NULL,
    leverage FLOAT NOT NULL DEFAULT 5,
    mode NVARCHAR(20) NOT NULL DEFAULT 'replay',
    entry_price FLOAT NOT NULL,
    current_price FLOAT NOT NULL,
    stop_loss FLOAT NOT NULL,
    initial_stop_loss FLOAT NOT NULL,
    target_price FLOAT NOT NULL,
    trailing_trigger FLOAT NOT NULL,
    trailing_active BIT NOT NULL DEFAULT 0,
    breakeven_locked BIT NOT NULL DEFAULT 0,
    mfe FLOAT NOT NULL DEFAULT 0,
    mae FLOAT NOT NULL DEFAULT 0,
    strategy_tag NVARCHAR(100) NOT NULL DEFAULT 'Manual',
    rationale NVARCHAR(MAX) NOT NULL DEFAULT '',
    opened_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.paper_trades', 'U') IS NULL CREATE TABLE dbo.paper_trades (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    symbol NVARCHAR(50) NOT NULL,
    sector NVARCHAR(50) NOT NULL DEFAULT 'NSE',
    direction NVARCHAR(10) NOT NULL,
    qty INT NOT NULL,
    leverage FLOAT NOT NULL DEFAULT 5,
    mode NVARCHAR(20) NOT NULL DEFAULT 'replay',
    entry_price FLOAT NOT NULL,
    exit_price FLOAT NOT NULL,
    stop_loss FLOAT NOT NULL,
    target_price FLOAT NOT NULL,
    gross_pnl FLOAT NOT NULL,
    total_charges FLOAT NOT NULL,
    brokerage FLOAT NOT NULL,
    stt FLOAT NOT NULL,
    exchange_txn FLOAT NOT NULL,
    sebi FLOAT NOT NULL,
    stamp_duty FLOAT NOT NULL,
    gst FLOAT NOT NULL,
    slippage FLOAT NOT NULL,
    net_pnl FLOAT NOT NULL,
    mfe FLOAT NOT NULL DEFAULT 0,
    mae FLOAT NOT NULL DEFAULT 0,
    exit_reason NVARCHAR(100) NOT NULL,
    strategy_tag NVARCHAR(100) NOT NULL DEFAULT 'Manual',
    rationale NVARCHAR(MAX) NOT NULL DEFAULT '',
    opened_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    closed_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.trade_tags', 'U') IS NULL CREATE TABLE dbo.trade_tags (
    id INT IDENTITY(1,1) PRIMARY KEY,
    trade_id INT NOT NULL FOREIGN KEY REFERENCES dbo.paper_trades(id) ON DELETE CASCADE,
    tag NVARCHAR(100) NOT NULL,
    note NVARCHAR(MAX) NOT NULL DEFAULT '',
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.price_alerts', 'U') IS NULL CREATE TABLE dbo.price_alerts (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    symbol NVARCHAR(50) NOT NULL,
    condition_type NVARCHAR(50) NOT NULL,
    threshold FLOAT NOT NULL,
    note NVARCHAR(MAX) NOT NULL DEFAULT '',
    active BIT NOT NULL DEFAULT 1,
    triggered BIT NOT NULL DEFAULT 0,
    triggered_at DATETIME2 NULL,
    triggered_price FLOAT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.watchlists', 'U') IS NULL CREATE TABLE dbo.watchlists (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(MAX) NOT NULL DEFAULT '',
    symbols_json NVARCHAR(MAX) NOT NULL DEFAULT '[]',
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.playbook_notes', 'U') IS NULL CREATE TABLE dbo.playbook_notes (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    title NVARCHAR(200) NOT NULL,
    category NVARCHAR(100) NOT NULL DEFAULT 'Setup',
    symbol NVARCHAR(50) NOT NULL DEFAULT '',
    content NVARCHAR(MAX) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.daily_routines', 'U') IS NULL CREATE TABLE dbo.daily_routines (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    phase NVARCHAR(50) NOT NULL DEFAULT 'Pre-Market',
    title NVARCHAR(200) NOT NULL,
    detail NVARCHAR(MAX) NOT NULL DEFAULT '',
    completed BIT NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.risk_configs', 'U') IS NULL CREATE TABLE dbo.risk_configs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    capital_per_stock FLOAT NOT NULL DEFAULT 10000,
    net_target_per_trade FLOAT NOT NULL DEFAULT 100,
    daily_profit_goal FLOAT NOT NULL DEFAULT 100,
    daily_max_loss FLOAT NOT NULL DEFAULT 250,
    max_open_positions INT NOT NULL DEFAULT 3,
    paper_slippage_bps FLOAT NOT NULL DEFAULT 5,
    max_consecutive_losses INT NOT NULL DEFAULT 2,
    sector_cap INT NOT NULL DEFAULT 2,
    leverage FLOAT NOT NULL DEFAULT 5,
    risk_tier NVARCHAR(50) NOT NULL DEFAULT 'balanced',
    adx_min_threshold FLOAT NOT NULL DEFAULT 20,
    daily_goal_lock_enabled BIT NOT NULL DEFAULT 1,
    trailing_stop_enabled BIT NOT NULL DEFAULT 1,
    regime_filter_enabled BIT NOT NULL DEFAULT 1,
    kill_switch_active BIT NOT NULL DEFAULT 0,
    kill_switch_reason NVARCHAR(MAX) NOT NULL DEFAULT '',
    daily_goal_locked BIT NOT NULL DEFAULT 0,
    auto_trader_active BIT NOT NULL DEFAULT 0,
    auto_trader_mode NVARCHAR(50) NOT NULL DEFAULT 'replay',
    auto_data_mode NVARCHAR(50) NOT NULL DEFAULT 'replay_paper',
    only_sell_on_profit BIT NOT NULL DEFAULT 0,
    enforce_mis_cutoff BIT NOT NULL DEFAULT 1,
    live_feed_interval_ms INT NOT NULL DEFAULT 1000,
    auto_strategy_source NVARCHAR(50) NOT NULL DEFAULT 'builtin_confluence',
    auto_builtin_strategies NVARCHAR(MAX) NOT NULL DEFAULT '["vwap","orb","ema","rsi","rvol","mean_reversion"]',
    auto_custom_strategy_id INT NULL,
    active_plan_json NVARCHAR(MAX) NOT NULL DEFAULT '',
    tracked_symbols NVARCHAR(MAX) NOT NULL DEFAULT '["RELIANCE","HDFCBANK","ICICIBANK","INFY"]',
    strategy_weights NVARCHAR(MAX) NOT NULL DEFAULT '{"vwap":1,"orb":1,"ema":1,"rsi":0.9,"rvol":0.85,"mean_reversion":0.5}',
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.decision_logs', 'U') IS NULL CREATE TABLE dbo.decision_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    event_type NVARCHAR(50) NOT NULL,
    symbol NVARCHAR(50) NOT NULL DEFAULT '',
    price FLOAT NULL,
    reasoning NVARCHAR(MAX) NOT NULL,
    mode NVARCHAR(20) NOT NULL DEFAULT 'replay',
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.strategy_runs', 'U') IS NULL CREATE TABLE dbo.strategy_runs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    run_type NVARCHAR(50) NOT NULL,
    symbol NVARCHAR(50) NOT NULL,
    params_json NVARCHAR(MAX) NOT NULL DEFAULT '{}',
    summary_json NVARCHAR(MAX) NOT NULL DEFAULT '{}',
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`,
  `IF OBJECT_ID('dbo.custom_strategies', 'U') IS NULL CREATE TABLE dbo.custom_strategies (
    id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(MAX) NOT NULL DEFAULT '',
    symbol_default NVARCHAR(50) NOT NULL DEFAULT 'RELIANCE',
    code NVARCHAR(MAX) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    last_result_json NVARCHAR(MAX) NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
  )`
];
var mssqlPool = null;
var mssqlConnected = false;
var mssqlInitPromise = null;
function isPlaceholderConn(conn) {
  if (!conn) return true;
  const lower = conn.toLowerCase();
  return lower.includes("your-project") || lower.includes("your_password") || lower.includes("yourserver.database.windows.net") || lower.includes("placeholder");
}
var rawMssqlConnStr = (process.env["MSSQL_CONNECTION_STRING"] || "").trim();
var hasMssqlConfig = !isPlaceholderConn(rawMssqlConnStr);
function isMssqlConnected() {
  return mssqlConnected && mssqlPool !== null;
}
async function ensureMssqlReady() {
  if (!hasMssqlConfig) return false;
  if (mssqlConnected && mssqlPool) return true;
  if (mssqlInitPromise) return mssqlInitPromise;
  mssqlInitPromise = (async () => {
    try {
      const sqlMod = await import("mssql");
      const sqlDriver = sqlMod.default ?? sqlMod;
      const cfg = parseMssqlConfig(rawMssqlConnStr);
      const pool = new sqlDriver.ConnectionPool(cfg);
      await pool.connect();
      for (const ddl of MSSQL_TABLE_DDL) {
        await pool.request().query(ddl);
      }
      mssqlPool = pool;
      mssqlConnected = true;
      console.log("[arthapaper-msssql] Connected to Microsoft SQL Server (MSSQL) & schema verified.");
      return true;
    } catch (err) {
      mssqlPool = null;
      mssqlConnected = false;
      console.warn(
        "[arthapaper-msssql] MSSQL unavailable \u2014 running in-memory fallback mode:",
        err instanceof Error ? err.message : String(err)
      );
      return false;
    }
  })();
  return mssqlInitPromise;
}
if (hasMssqlConfig) {
  void ensureMssqlReady();
}
function encodeForMssql(val, col) {
  if (val === void 0 || val === null) return null;
  if (col.isJson) return typeof val === "string" ? val : JSON.stringify(val);
  if (col.isBool) return Boolean(val);
  if (col.isDate) return val instanceof Date ? val : new Date(String(val));
  if (col.isBigInt) return typeof val === "number" ? Math.trunc(val) : val;
  return val;
}
function decodeFromMssql(row, table) {
  const out = {};
  for (const [sqlKey, rawVal] of Object.entries(row)) {
    const col = table.bySqlName.get(sqlKey);
    if (!col) {
      out[sqlKey] = rawVal;
      continue;
    }
    let val = rawVal;
    if (col.isJson && typeof val === "string") {
      try {
        val = JSON.parse(val);
      } catch {
      }
    } else if (col.isBool && val !== null && val !== void 0) {
      val = Boolean(val);
    } else if (col.isBigInt && typeof val === "string") {
      const n = Number(val);
      if (Number.isFinite(n)) val = n;
    }
    out[col.jsName] = val;
  }
  return out;
}
function isDrizzleColumn(node) {
  return Boolean(node && typeof node === "object" && typeof node.name === "string" && "table" in node && !("queryChunks" in node));
}
function isDrizzleParam(node) {
  return Boolean(node && typeof node === "object" && "value" in node && !Array.isArray(node.value) && "encoder" in node);
}
function isDrizzleStringChunk(node) {
  return Boolean(node && typeof node === "object" && Array.isArray(node.value) && !("encoder" in node));
}
function compileSqlExpr(expr, table, params) {
  if (!expr || !Array.isArray(expr.queryChunks)) {
    throw new Error("Unsupported SQL expression");
  }
  const parts = [];
  for (const chunk of expr.queryChunks) {
    if (isDrizzleStringChunk(chunk)) {
      const txt = chunk.value.join("");
      if (txt === " = " || txt === " != " || txt === " <> " || txt === " < " || txt === " <= " || txt === " > " || txt === " >= " || txt === " and " || txt === " or " || txt === "(" || txt === ")" || txt === "" || txt === " asc" || txt === " desc" || txt === "count(" || txt === "max(" || txt === "min(" || txt === "sum(" || txt === "*") {
        parts.push(txt);
      } else if (/^\s*(is null|is not null|not\s*\(|in\s*\(|,\s*)\s*$/i.test(txt)) {
        parts.push(txt);
      } else {
        throw new Error(`Unsupported SQL token: ${JSON.stringify(txt)}`);
      }
    } else if (isDrizzleColumn(chunk)) {
      const col = assertSqlCol(table, chunk.name);
      parts.push(`[dbo].${quoteId(table.sqlName)}.${quoteId(col.sqlName)}`);
    } else if (isDrizzleParam(chunk)) {
      const pName = `p${params.length}`;
      const encName = chunk.encoder?.name;
      let val = chunk.value;
      if (encName) {
        const col = table.bySqlName.get(encName) || table.byJsName.get(encName);
        if (col) val = encodeForMssql(val, col);
      }
      params.push({ name: pName, value: val });
      parts.push(`@${pName}`);
    } else if (chunk && typeof chunk === "object" && Array.isArray(chunk.queryChunks)) {
      parts.push(compileSqlExpr(chunk, table, params));
    } else {
      throw new Error("Unsupported SQL chunk type");
    }
  }
  return parts.join("");
}
function getAggSpec(fields, table) {
  if (!fields || typeof fields !== "object") return null;
  const entries = Object.entries(fields);
  if (entries.length !== 1) return null;
  const [alias, expr] = entries[0];
  if (!expr || !Array.isArray(expr.queryChunks)) return null;
  const first = expr.queryChunks[0];
  const fnRaw = isDrizzleStringChunk(first) ? first.value.join("").trim().toLowerCase() : "";
  if (fnRaw === "count(") return { type: "count", alias };
  if (fnRaw === "max(" || fnRaw === "min(" || fnRaw === "sum(") {
    const colChunk = expr.queryChunks.find((c) => isDrizzleColumn(c));
    if (colChunk) {
      return {
        type: fnRaw.slice(0, -1),
        alias,
        col: assertSqlCol(table, colChunk.name)
      };
    }
  }
  return null;
}
function compileOrderBy(orderExprs, table) {
  const clauses = [];
  for (const expr of orderExprs) {
    if (!expr || !Array.isArray(expr.queryChunks)) continue;
    const colChunk = expr.queryChunks.find((c) => isDrizzleColumn(c));
    if (!colChunk) continue;
    const col = assertSqlCol(table, colChunk.name);
    const hasDesc = expr.queryChunks.some(
      (c) => isDrizzleStringChunk(c) && /\bdesc\b/i.test(c.value.join(""))
    );
    clauses.push(`${quoteId(col.sqlName)} ${hasDesc ? "DESC" : "ASC"}`);
  }
  return clauses.length ? ` ORDER BY ${clauses.join(", ")}` : "";
}
function getConflictCols(conflictArg, table) {
  const raw = conflictArg?.target;
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr.filter((c) => isDrizzleColumn(c)).map((c) => assertSqlCol(table, c.name));
}
var memoryTables = /* @__PURE__ */ new Map();
var memoryAutoId = /* @__PURE__ */ new Map();
function getMemRows(tableName) {
  let rows = memoryTables.get(tableName);
  if (!rows) {
    rows = [];
    memoryTables.set(tableName, rows);
  }
  return rows;
}
function nextMemId(tableName) {
  const cur = (memoryAutoId.get(tableName) || 0) + 1;
  memoryAutoId.set(tableName, cur);
  return cur;
}
function evalConditionInMem(row, cond, table) {
  if (!cond || !Array.isArray(cond.queryChunks)) return true;
  const qc = cond.queryChunks;
  if (qc.length >= 3 && isDrizzleStringChunk(qc[0]) && qc[0].value.join("").trim() === "(" && isDrizzleStringChunk(qc[qc.length - 1]) && qc[qc.length - 1].value.join("").trim() === ")") {
    const inner = qc.slice(1, -1);
    if (inner.length === 1 && Array.isArray(inner[0]?.queryChunks)) {
      return evalConditionInMem(row, inner[0], table);
    }
  }
  const hasLogicOp = qc.some(
    (c) => isDrizzleStringChunk(c) && /^\s*(and|or)\s*$/i.test(c.value.join(""))
  );
  if (hasLogicOp) {
    const isOr = qc.some((c) => isDrizzleStringChunk(c) && /^\s*or\s*$/i.test(c.value.join("")));
    const subExprs = qc.filter((c) => c && typeof c === "object" && Array.isArray(c.queryChunks));
    if (subExprs.length > 0) {
      return isOr ? subExprs.some((s) => evalConditionInMem(row, s, table)) : subExprs.every((s) => evalConditionInMem(row, s, table));
    }
  }
  const nestedOnly = qc.filter((c) => c && typeof c === "object" && Array.isArray(c.queryChunks));
  const hasCol = qc.some((c) => isDrizzleColumn(c));
  if (!hasCol && nestedOnly.length === 1) {
    return evalConditionInMem(row, nestedOnly[0], table);
  }
  const colChunk = qc.find((c) => isDrizzleColumn(c));
  const opChunk = qc.find(
    (c) => isDrizzleStringChunk(c) && /^\s*(=|!=|<>|<=|>=|<|>|is null|is not null)\s*$/i.test(c.value.join(""))
  );
  const paramChunk = qc.find((c) => isDrizzleParam(c));
  if (!colChunk || !opChunk) return true;
  const col = assertSqlCol(table, colChunk.name);
  const actual = row[col.jsName];
  const op = opChunk.value.join("").trim().toLowerCase();
  if (op === "is null") return actual === null || actual === void 0;
  if (op === "is not null") return actual !== null && actual !== void 0;
  const expected = paramChunk ? paramChunk.value : void 0;
  switch (op) {
    case "=":
      return actual === expected;
    case "!=":
    case "<>":
      return actual !== expected;
    case "<":
      return actual < expected;
    case "<=":
      return actual <= expected;
    case ">":
      return actual > expected;
    case ">=":
      return actual >= expected;
    default:
      return true;
  }
}
function sortInMem(rows, orderExprs, table) {
  if (!orderExprs.length) return rows;
  const specs = orderExprs.map((expr) => {
    if (!expr || !Array.isArray(expr.queryChunks)) return null;
    const colChunk = expr.queryChunks.find((c) => isDrizzleColumn(c));
    if (!colChunk) return null;
    const col = assertSqlCol(table, colChunk.name);
    const isDesc = expr.queryChunks.some(
      (c) => isDrizzleStringChunk(c) && /\bdesc\b/i.test(c.value.join(""))
    );
    return { jsName: col.jsName, isDesc };
  }).filter((s) => Boolean(s));
  if (!specs.length) return rows;
  return [...rows].sort((a, b) => {
    for (const s of specs) {
      const av = a[s.jsName];
      const bv = b[s.jsName];
      if (av === bv) continue;
      const aCmp = av instanceof Date ? av.getTime() : av;
      const bCmp = bv instanceof Date ? bv.getTime() : bv;
      if (aCmp === void 0 || aCmp === null) return s.isDesc ? 1 : -1;
      if (bCmp === void 0 || bCmp === null) return s.isDesc ? -1 : 1;
      if (aCmp < bCmp) return s.isDesc ? 1 : -1;
      if (aCmp > bCmp) return s.isDesc ? -1 : 1;
    }
    return 0;
  });
}
function memDefaultsForInsert(table, raw) {
  const now = /* @__PURE__ */ new Date();
  const row = {};
  for (const col of table.byJsName.values()) {
    if (col.jsName in raw && raw[col.jsName] !== void 0) {
      row[col.jsName] = raw[col.jsName];
    } else if (col.jsName === "id" && table.sqlName !== "integration_state") {
      row[col.jsName] = nextMemId(table.sqlName);
    } else if (col.jsName === "createdAt" || col.jsName === "updatedAt" || col.jsName === "openedAt" || col.jsName === "closedAt") {
      row[col.jsName] = now;
    } else if (col.hasDefault && col.defaultVal !== void 0 && !(typeof col.defaultVal === "object" && col.defaultVal !== null && "queryChunks" in col.defaultVal)) {
      row[col.jsName] = col.defaultVal && typeof col.defaultVal === "object" ? JSON.parse(JSON.stringify(col.defaultVal)) : col.defaultVal;
    } else if (col.isBool) {
      row[col.jsName] = false;
    } else if (col.isJson) {
      row[col.jsName] = col.jsName === "symbolsJson" ? [] : {};
    } else {
      row[col.jsName] = null;
    }
  }
  return row;
}
function projectRow(row, fields, table) {
  if (!fields || typeof fields !== "object") return { ...row };
  const out = {};
  for (const [alias, expr] of Object.entries(fields)) {
    if (isDrizzleColumn(expr)) {
      const col = assertSqlCol(table, expr.name);
      out[alias] = row[col.jsName];
    } else {
      out[alias] = row[alias];
    }
  }
  return out;
}
var db = {
  select: (fields) => {
    let table = null;
    let condition = null;
    let orderExprs = [];
    let limitCount = null;
    const execute = async () => {
      if (!table) return [];
      const activeTable = table;
      const connected = await ensureMssqlReady();
      const agg = getAggSpec(fields, activeTable);
      if (connected && mssqlPool) {
        const req = mssqlPool.request();
        const params = [];
        const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
        let selectClause = "*";
        if (agg) {
          if (agg.type === "count") {
            selectClause = `COUNT(*) AS ${quoteId(agg.alias)}`;
          } else if (agg.col) {
            selectClause = `${agg.type.toUpperCase()}(${quoteId(agg.col.sqlName)}) AS ${quoteId(agg.alias)}`;
          }
        } else if (fields && typeof fields === "object") {
          const proj = [];
          for (const [alias, expr] of Object.entries(fields)) {
            if (isDrizzleColumn(expr)) {
              const col = assertSqlCol(activeTable, expr.name);
              proj.push(`${quoteId(col.sqlName)} AS ${quoteId(alias)}`);
            }
          }
          if (proj.length > 0) selectClause = proj.join(", ");
        }
        const topClause = !agg && typeof limitCount === "number" && limitCount >= 0 ? `TOP (${Math.trunc(limitCount)}) ` : "";
        const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : "";
        const orderClause = !agg ? compileOrderBy(orderExprs, activeTable) : "";
        for (const p of params) {
          req.input(p.name, p.value);
        }
        const query = `SELECT ${topClause}${selectClause} FROM ${tblSql}${whereClause}${orderClause}`;
        const result = await req.query(query);
        const rows = result.recordset || [];
        if (agg) return rows;
        if (fields && typeof fields === "object") {
          return rows.map((r) => {
            const out = {};
            for (const [alias, expr] of Object.entries(fields)) {
              let v = r[alias];
              if (isDrizzleColumn(expr)) {
                const col = assertSqlCol(activeTable, expr.name);
                if (col.isJson && typeof v === "string") {
                  try {
                    v = JSON.parse(v);
                  } catch {
                  }
                } else if (col.isBool && v !== null && v !== void 0) {
                  v = Boolean(v);
                }
              }
              out[alias] = v;
            }
            return out;
          });
        }
        return rows.map((r) => decodeFromMssql(r, activeTable));
      }
      const srcRows = getMemRows(activeTable.sqlName);
      let filtered = condition ? srcRows.filter((r) => evalConditionInMem(r, condition, activeTable)) : [...srcRows];
      if (agg) {
        if (agg.type === "count") return [{ [agg.alias]: filtered.length }];
        if (agg.col) {
          const vals = filtered.map((r) => r[agg.col.jsName]).filter((v) => typeof v === "number" && Number.isFinite(v));
          if (agg.type === "max") return [{ [agg.alias]: vals.length ? Math.max(...vals) : null }];
          if (agg.type === "min") return [{ [agg.alias]: vals.length ? Math.min(...vals) : null }];
          if (agg.type === "sum") return [{ [agg.alias]: vals.reduce((a, b) => a + b, 0) }];
        }
      }
      filtered = sortInMem(filtered, orderExprs, activeTable);
      if (typeof limitCount === "number" && limitCount >= 0) {
        filtered = filtered.slice(0, limitCount);
      }
      return filtered.map((r) => projectRow(r, fields, activeTable));
    };
    let memo = null;
    const run = () => {
      if (!memo) memo = execute();
      return memo;
    };
    const chain = {
      from: (t) => {
        table = assertTableMeta(t);
        return chain;
      },
      where: (c) => {
        condition = c;
        return chain;
      },
      orderBy: (...args) => {
        orderExprs = args;
        return chain;
      },
      limit: (n) => {
        limitCount = n;
        return chain;
      },
      then: (resolve, reject) => run().then(resolve, reject),
      catch: (reject) => run().catch(reject),
      finally: (f) => run().finally(f)
    };
    return chain;
  },
  insert: (t) => {
    const activeTable = assertTableMeta(t);
    return {
      values: (val) => {
        const rawItems = Array.isArray(val) ? val : [val];
        let ignoreConflicts = false;
        let conflictTargetCols = [];
        const execute = async () => {
          const connected = await ensureMssqlReady();
          if (connected && mssqlPool) {
            const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
            const insertedRows = [];
            for (const item of rawItems) {
              const req = mssqlPool.request();
              const cols = [];
              const paramNames = [];
              let pIdx = 0;
              for (const [k, rawV] of Object.entries(item)) {
                if (rawV === void 0) continue;
                const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
                if (!col) continue;
                const pName = `v${pIdx++}`;
                req.input(pName, encodeForMssql(rawV, col));
                cols.push(col);
                paramNames.push(`@${pName}`);
              }
              const colList = cols.map((c) => quoteId(c.sqlName)).join(", ");
              const valList = paramNames.join(", ");
              let sqlText = `INSERT INTO ${tblSql} (${colList}) OUTPUT INSERTED.* VALUES (${valList})`;
              if (ignoreConflicts && conflictTargetCols.length > 0) {
                const checks = [];
                for (const cCol of conflictTargetCols) {
                  const cVal = item[cCol.jsName] !== void 0 ? item[cCol.jsName] : item[cCol.sqlName];
                  if (cVal === void 0) continue;
                  const cParam = `c${pIdx++}`;
                  req.input(cParam, encodeForMssql(cVal, cCol));
                  checks.push(`${quoteId(cCol.sqlName)} = @${cParam}`);
                }
                if (checks.length > 0) {
                  sqlText = `IF NOT EXISTS (SELECT 1 FROM ${tblSql} WHERE ${checks.join(" AND ")}) BEGIN INSERT INTO ${tblSql} (${colList}) OUTPUT INSERTED.* VALUES (${valList}) END`;
                }
              }
              try {
                const result = await req.query(sqlText);
                for (const r of result.recordset || []) {
                  insertedRows.push(decodeFromMssql(r, activeTable));
                }
              } catch (err) {
                if (ignoreConflicts && (err?.number === 2627 || err?.number === 2601)) {
                  continue;
                }
                throw err;
              }
            }
            return insertedRows;
          }
          const rows = getMemRows(activeTable.sqlName);
          const inserted = [];
          for (const item of rawItems) {
            if (ignoreConflicts) {
              const targetSets = [];
              if (conflictTargetCols.length > 0) {
                targetSets.push(conflictTargetCols);
              } else {
                if (activeTable.primaryCols.length > 0) {
                  targetSets.push(activeTable.primaryCols);
                }
                for (const uCol of activeTable.uniqueCols) {
                  targetSets.push([uCol]);
                }
              }
              const dup = targetSets.some((cols) => {
                const hasIncoming = cols.every((c) => item[c.jsName] !== void 0 || item[c.sqlName] !== void 0);
                if (!hasIncoming) return false;
                return rows.some(
                  (existing) => cols.every((c) => {
                    const incoming = item[c.jsName] !== void 0 ? item[c.jsName] : item[c.sqlName];
                    return existing[c.jsName] === incoming;
                  })
                );
              });
              if (dup) continue;
            }
            const nextRow = memDefaultsForInsert(activeTable, item);
            rows.push(nextRow);
            inserted.push({ ...nextRow });
          }
          return inserted;
        };
        let memo = null;
        const run = () => {
          if (!memo) memo = execute();
          return memo;
        };
        const chain = {
          onConflictDoNothing: (cfg) => {
            ignoreConflicts = true;
            const parsed = getConflictCols(cfg, activeTable);
            conflictTargetCols = parsed.length > 0 ? parsed : activeTable.primaryCols;
            return chain;
          },
          returning: () => run(),
          then: (resolve, reject) => run().then(resolve, reject),
          catch: (reject) => run().catch(reject),
          finally: (f) => run().finally(f)
        };
        return chain;
      }
    };
  },
  update: (t) => {
    const activeTable = assertTableMeta(t);
    return {
      set: (patch) => {
        let condition = null;
        const execute = async () => {
          const connected = await ensureMssqlReady();
          if (connected && mssqlPool) {
            const req = mssqlPool.request();
            const params = [];
            const sets = [];
            let pIdx = 0;
            for (const [k, rawV] of Object.entries(patch)) {
              if (rawV === void 0) continue;
              const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
              if (!col) continue;
              const pName = `u${pIdx++}`;
              req.input(pName, encodeForMssql(rawV, col));
              sets.push(`${quoteId(col.sqlName)} = @${pName}`);
            }
            if (sets.length === 0) return [];
            const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
            const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : "";
            for (const p of params) {
              req.input(p.name, p.value);
            }
            const sqlText = `UPDATE ${tblSql} SET ${sets.join(", ")} OUTPUT INSERTED.*${whereClause}`;
            const result = await req.query(sqlText);
            return (result.recordset || []).map((r) => decodeFromMssql(r, activeTable));
          }
          const rows = getMemRows(activeTable.sqlName);
          const updated = [];
          for (let i = 0; i < rows.length; i++) {
            if (!condition || evalConditionInMem(rows[i], condition, activeTable)) {
              const next = { ...rows[i] };
              for (const [k, rawV] of Object.entries(patch)) {
                if (rawV === void 0) continue;
                const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
                if (col) next[col.jsName] = rawV;
              }
              rows[i] = next;
              updated.push({ ...next });
            }
          }
          return updated;
        };
        let memo = null;
        const run = () => {
          if (!memo) memo = execute();
          return memo;
        };
        const chain = {
          where: (c) => {
            condition = c;
            return chain;
          },
          returning: () => run(),
          then: (resolve, reject) => run().then(resolve, reject),
          catch: (reject) => run().catch(reject),
          finally: (f) => run().finally(f)
        };
        return chain;
      }
    };
  },
  delete: (t) => {
    const activeTable = assertTableMeta(t);
    let condition = null;
    const execute = async () => {
      const connected = await ensureMssqlReady();
      if (connected && mssqlPool) {
        const req = mssqlPool.request();
        const params = [];
        const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
        const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : "";
        for (const p of params) {
          req.input(p.name, p.value);
        }
        await req.query(`DELETE FROM ${tblSql}${whereClause}`);
        return [];
      }
      const rows = getMemRows(activeTable.sqlName);
      if (!condition) {
        rows.length = 0;
        return [];
      }
      const kept = rows.filter((r) => !evalConditionInMem(r, condition, activeTable));
      rows.length = 0;
      rows.push(...kept);
      return [];
    };
    let memo = null;
    const run = () => {
      if (!memo) memo = execute();
      return memo;
    };
    const chain = {
      where: (c) => {
        condition = c;
        return chain;
      },
      then: (resolve, reject) => run().then(resolve, reject),
      catch: (reject) => run().catch(reject),
      finally: (f) => run().finally(f)
    };
    return chain;
  }
};

// server/db.ts
function getDbDisplayPath() {
  return isMssqlConnected() ? "Microsoft SQL Server (MSSQL \xB7 dbo)" : "In-Memory Fallback (set MSSQL_CONNECTION_STRING locally)";
}
var _mssqlConn = process.env["MSSQL_CONNECTION_STRING"]?.trim() ?? "";
var DEFAULT_TRACKED_SYMBOLS = ["RELIANCE", "HDFCBANK", "ICICIBANK", "INFY"];
var DEFAULT_BUILTIN_STRATEGIES = ["vwap", "orb", "ema", "rsi", "rvol", "mean_reversion"];
var DEFAULT_STRATEGY_WEIGHTS = {
  vwap: 1,
  orb: 1,
  ema: 1,
  rsi: 0.9,
  rvol: 0.85,
  mean_reversion: 0.5
};
var cachedOwnerId = null;
async function resolveOwnerUserId() {
  if (cachedOwnerId !== null) return cachedOwnerId;
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.role, "owner")).orderBy(asc(users.id)).limit(1);
  if (owner) {
    cachedOwnerId = owner.id;
    return owner.id;
  }
  const [first] = await db.select({ id: users.id }).from(users).orderBy(asc(users.id)).limit(1);
  if (first) {
    cachedOwnerId = first.id;
    return first.id;
  }
  return 1;
}
async function ensureUserWorkspaceDefaults(userId) {
  const cap = Number(process.env.CAPITAL_PER_STOCK) || 1e4;
  const target = Number(process.env.NET_TARGET_PER_TRADE) || 100;
  const maxOpen = Math.max(1, Math.min(10, Number(process.env.MAX_OPEN_POSITIONS) || 3));
  const slip = Number(process.env.PAPER_SLIPPAGE_BPS) || 5;
  await db.insert(riskConfigs).values({
    userId,
    capitalPerStock: cap,
    netTargetPerTrade: target,
    dailyProfitGoal: target,
    dailyMaxLoss: 250,
    maxOpenPositions: maxOpen,
    paperSlippageBps: slip,
    trackedSymbols: DEFAULT_TRACKED_SYMBOLS,
    strategyWeights: DEFAULT_STRATEGY_WEIGHTS,
    updatedAt: /* @__PURE__ */ new Date()
  }).onConflictDoNothing({ target: riskConfigs.userId });
  const [wlAgg] = await db.select({ cnt: count() }).from(watchlists).where(eq(watchlists.userId, userId));
  if (Number(wlAgg?.cnt ?? 0) === 0) {
    const now = /* @__PURE__ */ new Date();
    await db.insert(watchlists).values([
      {
        userId,
        name: "Core Liquid Leaders",
        description: "High-liquidity Nifty large-caps ideal for tight intraday spreads.",
        symbolsJson: ["RELIANCE", "HDFCBANK", "ICICIBANK", "INFY"],
        createdAt: now,
        updatedAt: now
      },
      {
        userId,
        name: "Banking & Momentum",
        description: "Rate-sensitive leaders suited for ORB and VWAP breakout days.",
        symbolsJson: ["HDFCBANK", "ICICIBANK", "SBIN", "AXISBANK"],
        createdAt: now,
        updatedAt: now
      },
      {
        userId,
        name: "IT & Defensive Mix",
        description: "Lower-correlation IT and FMCG pair to balance sector risk.",
        symbolsJson: ["INFY", "TCS", "ITC", "HINDUNILVR"],
        createdAt: now,
        updatedAt: now
      }
    ]);
  }
  const [rtAgg] = await db.select({ cnt: count() }).from(dailyRoutines).where(eq(dailyRoutines.userId, userId));
  if (Number(rtAgg?.cnt ?? 0) === 0) {
    const now = /* @__PURE__ */ new Date();
    const defaults = [
      ["Pre-Market", "Check Upstox token & data mode", "Confirm live read-only sync or pick a replay scenario for practice."],
      ["Pre-Market", "Set daily net profit goal & max loss", "Lock realistic target after NSE fees and verify Daily Goal Lock is enabled."],
      ["Pre-Market", "Review ADX regime & top watchlist", "Avoid breakout entries in choppy low-ADX conditions."],
      ["Live Session", "Respect stop-loss & sector cap", "Never widen stops or exceed max open positions on tilt."],
      ["Live Session", "Verify 3:15 PM MIS square-off", "Ensure all intraday paper positions close cleanly before market close."],
      ["Post-Market", "Log one mistake & one lesson", "Capture trade notes in Playbook and export CSV ledger if needed."]
    ];
    await db.insert(dailyRoutines).values(
      defaults.map(([phase, title, detail], idx) => ({
        userId,
        phase,
        title,
        detail,
        completed: false,
        sortOrder: idx + 1,
        updatedAt: now
      }))
    );
  }
}
async function ensureSchemaTables() {
  await ensureMssqlReady();
}
async function initDatabase() {
  await ensureSchemaTables();
  await db.insert(integrationState).values({ id: 1, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoNothing({ target: integrationState.id });
  const ownerId = await resolveOwnerUserId();
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.id, ownerId));
  if (owner) {
    await ensureUserWorkspaceDefaults(owner.id);
  }
}
function serializeRiskConfig(row) {
  const tracked = Array.isArray(row.trackedSymbols) ? row.trackedSymbols.map((s) => String(s)) : DEFAULT_TRACKED_SYMBOLS;
  const builtinStrategies = Array.isArray(row.autoBuiltinStrategies) && row.autoBuiltinStrategies.length ? row.autoBuiltinStrategies.map((s) => String(s)) : [...DEFAULT_BUILTIN_STRATEGIES];
  const rawSource = String(row.autoStrategySource ?? "builtin_confluence");
  const autoStrategySource = rawSource === "custom_script" ? "custom_script" : rawSource === "predefined_selected" ? "predefined_selected" : "builtin_confluence";
  const weights = row.strategyWeights && typeof row.strategyWeights === "object" ? row.strategyWeights : DEFAULT_STRATEGY_WEIGHTS;
  let activePlan = null;
  if (row.activePlanJson) {
    try {
      activePlan = JSON.parse(row.activePlanJson);
    } catch {
      activePlan = null;
    }
  }
  return {
    id: row.id,
    capital_per_stock: Number(row.capitalPerStock ?? 1e4),
    net_target_per_trade: Number(row.netTargetPerTrade ?? 100),
    daily_profit_goal: Number(row.dailyProfitGoal ?? 100),
    daily_max_loss: Number(row.dailyMaxLoss ?? 250),
    max_open_positions: Number(row.maxOpenPositions ?? 3),
    paper_slippage_bps: Number(row.paperSlippageBps ?? 5),
    max_consecutive_losses: Number(row.maxConsecutiveLosses ?? 2),
    sector_cap: Number(row.sectorCap ?? 2),
    leverage: Number(row.leverage ?? 5),
    risk_tier: String(row.riskTier ?? "balanced"),
    adx_min_threshold: Number(row.adxMinThreshold ?? 20),
    daily_goal_lock_enabled: Boolean(row.dailyGoalLockEnabled),
    trailing_stop_enabled: Boolean(row.trailingStopEnabled),
    regime_filter_enabled: Boolean(row.regimeFilterEnabled),
    kill_switch_active: Boolean(row.killSwitchActive),
    kill_switch_reason: String(row.killSwitchReason ?? ""),
    daily_goal_locked: Boolean(row.dailyGoalLocked),
    auto_trader_active: Boolean(row.autoTraderActive),
    auto_trader_mode: String(row.autoTraderMode ?? "replay"),
    auto_data_mode: row.autoDataMode === "live_upstox_paper" ? "live_upstox_paper" : "replay_paper",
    only_sell_on_profit: Boolean(row.onlySellOnProfit),
    enforce_mis_cutoff: row.enforceMisCutoff === void 0 ? true : Boolean(row.enforceMisCutoff),
    live_feed_interval_ms: Math.max(100, Math.min(1e4, Number(row.liveFeedIntervalMs ?? 1e3))),
    auto_strategy_source: autoStrategySource,
    auto_builtin_strategies: builtinStrategies,
    auto_custom_strategy_id: row.autoCustomStrategyId !== null && row.autoCustomStrategyId !== void 0 ? Number(row.autoCustomStrategyId) : null,
    tracked_symbols_json: JSON.stringify(tracked),
    tracked_symbols: tracked,
    active_plan_json: String(row.activePlanJson ?? ""),
    strategy_weights_json: JSON.stringify(weights),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt ?? ""),
    strategy_weights: weights,
    active_plan: activePlan
  };
}
async function getRiskConfig(userId) {
  const uid = userId ?? await resolveOwnerUserId();
  let [row] = await db.select().from(riskConfigs).where(eq(riskConfigs.userId, uid));
  if (!row) {
    const cap = Number(process.env.CAPITAL_PER_STOCK) || 1e4;
    const target = Number(process.env.NET_TARGET_PER_TRADE) || 100;
    const maxOpen = Math.max(1, Math.min(10, Number(process.env.MAX_OPEN_POSITIONS) || 3));
    const slip = Number(process.env.PAPER_SLIPPAGE_BPS) || 5;
    await db.insert(riskConfigs).values({
      userId: uid,
      capitalPerStock: cap,
      netTargetPerTrade: target,
      dailyProfitGoal: target,
      dailyMaxLoss: 250,
      maxOpenPositions: maxOpen,
      paperSlippageBps: slip,
      trackedSymbols: DEFAULT_TRACKED_SYMBOLS,
      strategyWeights: DEFAULT_STRATEGY_WEIGHTS,
      updatedAt: /* @__PURE__ */ new Date()
    }).onConflictDoNothing({ target: riskConfigs.userId });
    [row] = await db.select().from(riskConfigs).where(eq(riskConfigs.userId, uid));
  }
  return serializeRiskConfig(row);
}
function serializePosition(row) {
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
    opened_at: row.openedAt instanceof Date ? row.openedAt.toISOString() : String(row.openedAt)
  };
}
function serializeTrade(row) {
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
    closed_at: row.closedAt instanceof Date ? row.closedAt.toISOString() : String(row.closedAt)
  };
}
function serializeDecision(row) {
  return {
    id: row.id,
    user_id: row.userId,
    event_type: row.eventType,
    symbol: row.symbol,
    price: row.price,
    reasoning: row.reasoning,
    mode: row.mode,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt)
  };
}
function serializeStrategyRun(row) {
  return {
    id: row.id,
    user_id: row.userId,
    run_type: row.runType,
    symbol: row.symbol,
    params_json: JSON.stringify(row.paramsJson ?? {}),
    summary_json: JSON.stringify(row.summaryJson ?? {}),
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt)
  };
}
function serializeAlert(row) {
  return {
    id: row.id,
    user_id: row.userId,
    symbol: row.symbol,
    condition_type: row.conditionType,
    threshold: row.threshold,
    note: row.note,
    active: row.active ? 1 : 0,
    triggered: row.triggered ? 1 : 0,
    triggered_at: row.triggeredAt instanceof Date ? row.triggeredAt.toISOString() : "",
    triggered_price: row.triggeredPrice ?? null,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt)
  };
}
function serializePlaybookNote(row) {
  return {
    id: row.id,
    user_id: row.userId,
    title: row.title,
    category: row.category,
    symbol: row.symbol,
    content: row.content,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}
function serializeRoutine(row) {
  return {
    id: row.id,
    user_id: row.userId,
    phase: row.phase,
    title: row.title,
    detail: row.detail,
    completed: row.completed ? 1 : 0,
    sort_order: row.sortOrder,
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}
function serializeTelegramLog(row) {
  return {
    id: row.id,
    direction: row.direction,
    command_or_type: row.commandOrType,
    message: row.message,
    status: row.status,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt)
  };
}
async function logDecision(eventType, symbol, price, reasoning, mode = "replay", userId) {
  try {
    const uid = userId ?? await resolveOwnerUserId();
    await db.insert(decisionLogs).values({
      userId: uid,
      eventType,
      symbol,
      price,
      reasoning,
      mode,
      createdAt: /* @__PURE__ */ new Date()
    });
  } catch (err) {
    console.error("Failed to write decision log to MSSQL:", err);
  }
}
async function logTelegram(direction, commandOrType, message, status) {
  try {
    await db.insert(telegramLogs).values({
      direction,
      commandOrType,
      message: message.slice(0, 1e3),
      status,
      createdAt: /* @__PURE__ */ new Date()
    });
  } catch (err) {
    console.error("Failed to write telegram log to MSSQL:", err);
  }
}

// server/paperEngine.ts
import { and, asc as asc2, count as count2, eq as eq4 } from "drizzle-orm";

// server/fees.ts
var r2 = (n) => Math.round(n * 100) / 100;
function computeNseIntradayCharges(entryPrice, exitPrice, qty, direction = "BUY", slippageBps = 5) {
  if (qty <= 0 || entryPrice <= 0 || exitPrice <= 0) {
    return {
      buy_turnover: 0,
      sell_turnover: 0,
      total_turnover: 0,
      brokerage: 0,
      stt: 0,
      exchange_txn: 0,
      sebi: 0,
      stamp_duty: 0,
      gst: 0,
      regulatory_charges: 0,
      slippage: 0,
      total_charges: 0,
      gross_pnl: 0,
      net_pnl: 0,
      breakeven_points: 0
    };
  }
  const isBuy = direction === "BUY";
  const buyPrice = isBuy ? entryPrice : exitPrice;
  const sellPrice = isBuy ? exitPrice : entryPrice;
  const buyTurnover = buyPrice * qty;
  const sellTurnover = sellPrice * qty;
  const totalTurnover = buyTurnover + sellTurnover;
  const brokerage = Math.min(20, buyTurnover * 3e-4) + Math.min(20, sellTurnover * 3e-4);
  const stt = sellTurnover * 25e-5;
  const exchangeTxn = totalTurnover * 297e-7;
  const sebi = totalTurnover * 1e-6;
  const stampDuty = buyTurnover * 3e-5;
  const gst = 0.18 * (brokerage + exchangeTxn + sebi);
  const regulatoryCharges = brokerage + stt + exchangeTxn + sebi + stampDuty + gst;
  const slippage = totalTurnover * (slippageBps / 1e4);
  const totalCharges = regulatoryCharges + slippage;
  const grossPnl = isBuy ? (exitPrice - entryPrice) * qty : (entryPrice - exitPrice) * qty;
  const netPnl = grossPnl - totalCharges;
  return {
    buy_turnover: r2(buyTurnover),
    sell_turnover: r2(sellTurnover),
    total_turnover: r2(totalTurnover),
    brokerage: r2(brokerage),
    stt: r2(stt),
    exchange_txn: r2(exchangeTxn),
    sebi: r2(sebi),
    stamp_duty: r2(stampDuty),
    gst: r2(gst),
    regulatory_charges: r2(regulatoryCharges),
    slippage: r2(slippage),
    total_charges: r2(totalCharges),
    gross_pnl: r2(grossPnl),
    net_pnl: r2(netPnl),
    breakeven_points: r2(totalCharges / qty)
  };
}
function solveTargetForNetProfit(entryPrice, qty, targetNetProfit, direction = "BUY", slippageBps = 5) {
  if (qty <= 0 || entryPrice <= 0) {
    return {
      target_price: entryPrice,
      move_points: 0,
      move_pct: 0,
      gross_needed: 0,
      charges: computeNseIntradayCharges(0, 0, 0, direction, slippageBps)
    };
  }
  const isBuy = direction === "BUY";
  const sign = isBuy ? 1 : -1;
  let exitPrice = entryPrice + sign * ((targetNetProfit + 15) / qty);
  for (let i = 0; i < 18; i++) {
    if (exitPrice <= 0.05) {
      exitPrice = 0.05;
      break;
    }
    const res = computeNseIntradayCharges(entryPrice, exitPrice, qty, direction, slippageBps);
    const diff = targetNetProfit - res.net_pnl;
    if (Math.abs(diff) < 0.02) break;
    exitPrice += sign * (diff / qty);
  }
  const tick = 0.05;
  exitPrice = isBuy ? Math.ceil(exitPrice / tick) * tick : Math.max(tick, Math.floor(exitPrice / tick) * tick);
  const charges = computeNseIntradayCharges(entryPrice, exitPrice, qty, direction, slippageBps);
  return {
    target_price: r2(exitPrice),
    move_points: r2(Math.abs(exitPrice - entryPrice)),
    move_pct: Math.round(Math.abs(exitPrice - entryPrice) / entryPrice * 1e5) / 1e3,
    gross_needed: charges.gross_pnl,
    charges
  };
}

// server/instruments.ts
var NSE_UNIVERSE = [
  { symbol: "RELIANCE", name: "Reliance Industries", sector: "Energy", instrument_key: "NSE_EQ|INE002A01018", base_price: 2486, volatility: 24e-4, avg_volume: 62e3 },
  { symbol: "HDFCBANK", name: "HDFC Bank Ltd", sector: "Banking", instrument_key: "NSE_EQ|INE040A01034", base_price: 1692, volatility: 22e-4, avg_volume: 94e3 },
  { symbol: "ICICIBANK", name: "ICICI Bank Ltd", sector: "Banking", instrument_key: "NSE_EQ|INE090A01021", base_price: 1278, volatility: 26e-4, avg_volume: 88e3 },
  { symbol: "INFY", name: "Infosys Ltd", sector: "IT", instrument_key: "NSE_EQ|INE009A01021", base_price: 1894, volatility: 25e-4, avg_volume: 54e3 },
  { symbol: "TCS", name: "Tata Consultancy Services", sector: "IT", instrument_key: "NSE_EQ|INE467B01029", base_price: 4148, volatility: 2e-3, avg_volume: 28e3 },
  { symbol: "SBIN", name: "State Bank of India", sector: "PSU Bank", instrument_key: "NSE_EQ|INE062A01020", base_price: 836, volatility: 31e-4, avg_volume: 112e3 },
  { symbol: "TATAMOTORS", name: "Tata Motors Ltd", sector: "Auto", instrument_key: "NSE_EQ|INE155A01022", base_price: 924, volatility: 34e-4, avg_volume: 98e3 },
  { symbol: "AXISBANK", name: "Axis Bank Ltd", sector: "Banking", instrument_key: "NSE_EQ|INE238A01034", base_price: 1164, volatility: 27e-4, avg_volume: 71e3 },
  { symbol: "BHARTIARTL", name: "Bharti Airtel Ltd", sector: "Telecom", instrument_key: "NSE_EQ|INE397D01024", base_price: 1612, volatility: 23e-4, avg_volume: 49e3 },
  { symbol: "ITC", name: "ITC Ltd", sector: "FMCG", instrument_key: "NSE_EQ|INE154A01025", base_price: 478, volatility: 19e-4, avg_volume: 145e3 },
  { symbol: "HINDUNILVR", name: "Hindustan Unilever Ltd", sector: "FMCG", instrument_key: "NSE_EQ|INE030A01027", base_price: 2385, volatility: 18e-4, avg_volume: 32e3 },
  { symbol: "KOTAKBANK", name: "Kotak Mahindra Bank", sector: "Banking", instrument_key: "NSE_EQ|INE237A01028", base_price: 1794, volatility: 24e-4, avg_volume: 51e3 },
  { symbol: "LT", name: "Larsen & Toubro Ltd", sector: "Infra", instrument_key: "NSE_EQ|INE018A01030", base_price: 3560, volatility: 23e-4, avg_volume: 27e3 },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical Ind.", sector: "Pharma", instrument_key: "NSE_EQ|INE044A01036", base_price: 1842, volatility: 22e-4, avg_volume: 34e3 },
  { symbol: "WIPRO", name: "Wipro Ltd", sector: "IT", instrument_key: "NSE_EQ|INE075A01022", base_price: 542, volatility: 28e-4, avg_volume: 86e3 },
  { symbol: "BAJFINANCE", name: "Bajaj Finance Ltd", sector: "NBFC", instrument_key: "NSE_EQ|INE296A01024", base_price: 6890, volatility: 31e-4, avg_volume: 22e3 },
  { symbol: "MARUTI", name: "Maruti Suzuki India", sector: "Auto", instrument_key: "NSE_EQ|INE585B01010", base_price: 11420, volatility: 24e-4, avg_volume: 14e3 },
  { symbol: "ASIANPAINT", name: "Asian Paints Ltd", sector: "Consumer", instrument_key: "NSE_EQ|INE021A01026", base_price: 2492, volatility: 21e-4, avg_volume: 29e3 }
];
var REPLAY_SCENARIOS = [
  { id: "trending_bull", label: "Trending Bull Session", description: "Clean ORB breakout with rising institutional RVOL and steady VWAP support.", session_date: "Simulated \xB7 Bull Trend" },
  { id: "breakout_rally", label: "High-Volatility Breakout", description: "Sharp mid-morning expansion favoring momentum RVOL breakouts and trailing stops.", session_date: "Simulated \xB7 High Volatility" },
  { id: "trending_bear", label: "Trending Bear Session", description: "Consistent selling below VWAP ideal for testing intraday SHORT strategies.", session_date: "Simulated \xB7 Bear Trend" },
  { id: "choppy_range", label: "Choppy Sideways Day", description: "Low-ADX mean-reverting range designed to verify regime filters & kill switches.", session_date: "Simulated \xB7 Choppy Range" }
];
var MAX_MARKET_DAYS = 60;
var ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isValidDateString(value) {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value.trim())) return false;
  const s = value.trim();
  const d = /* @__PURE__ */ new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function parseUtcDate(dateStr) {
  return /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
}
function formatUtcDate(d) {
  return d.toISOString().slice(0, 10);
}
function getIstTodayString() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(/* @__PURE__ */ new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}
var upstoxClosedDates = /* @__PURE__ */ new Set();
var upstoxSpecialOpenDates = /* @__PURE__ */ new Set();
var upstoxHolidayDescriptions = /* @__PURE__ */ new Map();
var upstoxHolidaysSyncedAt = 0;
function setUpstoxMarketCalendar(closedDates, specialOpenDates = [], descriptions) {
  upstoxClosedDates = new Set(Array.from(closedDates).filter((d) => isValidDateString(d)));
  upstoxSpecialOpenDates = new Set(Array.from(specialOpenDates).filter((d) => isValidDateString(d)));
  upstoxHolidayDescriptions = new Map(Object.entries(descriptions || {}));
  upstoxHolidaysSyncedAt = Date.now();
}
function getUpstoxCalendarInfo() {
  return {
    synced: upstoxHolidaysSyncedAt > 0,
    synced_at: upstoxHolidaysSyncedAt ? new Date(upstoxHolidaysSyncedAt).toISOString() : "",
    closed_count: upstoxClosedDates.size,
    special_open_count: upstoxSpecialOpenDates.size,
    descriptions: Object.fromEntries(upstoxHolidayDescriptions.entries())
  };
}
function isMarketDay(d) {
  const dateStr = formatUtcDate(d);
  if (upstoxClosedDates.has(dateStr)) return false;
  if (upstoxSpecialOpenDates.has(dateStr)) return true;
  const day = d.getUTCDay();
  return day !== 0 && day !== 6;
}
function getLatestMarketDay(refDateStr) {
  const todayStr = getIstTodayString();
  const baseStr = isValidDateString(refDateStr) ? refDateStr.trim() : todayStr;
  const capped = baseStr > todayStr ? todayStr : baseStr;
  const d = parseUtcDate(capped);
  let guard = 0;
  while (!isMarketDay(d) && guard < 30) {
    d.setUTCDate(d.getUTCDate() - 1);
    guard += 1;
  }
  return formatUtcDate(d);
}
function getLastMarketDays(count6, endDateStr) {
  const clamped = Math.max(1, Math.min(MAX_MARKET_DAYS, Math.floor(Number.isFinite(count6) ? count6 : 1)));
  const d = parseUtcDate(getLatestMarketDay(endDateStr));
  const dates = [];
  let guard = 0;
  while (dates.length < clamped && guard < MAX_MARKET_DAYS * 4) {
    if (isMarketDay(d)) {
      dates.push(formatUtcDate(d));
    }
    d.setUTCDate(d.getUTCDate() - 1);
    guard += 1;
  }
  return dates.reverse();
}
function getMarketDaysInRange(startDateStr, endDateStr) {
  const todayStr = getIstTodayString();
  const a = isValidDateString(startDateStr) ? startDateStr.trim() : getLatestMarketDay();
  const rawB = isValidDateString(endDateStr) ? endDateStr.trim() : a;
  const b = rawB > todayStr ? todayStr : rawB;
  if (a > todayStr) {
    const err = new Error("From date cannot be in the future.");
    err.status = 400;
    throw err;
  }
  if (a > b) {
    const err = new Error("Invalid date range: From date must be on or before To date.");
    err.status = 400;
    throw err;
  }
  const start = parseUtcDate(a);
  const end = parseUtcDate(b);
  const maxCalendarDays = MAX_MARKET_DAYS * 3;
  const cursor = new Date(end.getTime());
  const out = [];
  let steps = 0;
  while (cursor.getTime() >= start.getTime() && out.length < MAX_MARKET_DAYS && steps < maxCalendarDays) {
    if (isMarketDay(cursor)) {
      out.push(formatUtcDate(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    steps += 1;
  }
  if (out.length === 0) {
    const err = new Error(`No NSE trading days between ${a} and ${b} (market closed / holidays).`);
    err.status = 400;
    throw err;
  }
  return out.reverse();
}
function formatMarketWindowLabel(dates) {
  if (!dates.length) return getLatestMarketDay();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (dates.length === 1) return `${last} (1 trading day)`;
  return `${first} \u2192 ${last} (${dates.length} trading days)`;
}
function resolveMarketWindow(input) {
  const todayStr = getIstTodayString();
  const hasStart = isValidDateString(input?.start_date);
  const hasEnd = isValidDateString(input?.end_date);
  const startStr = hasStart ? String(input.start_date).trim() : "";
  const rawEndStr = hasEnd ? String(input.end_date).trim() : "";
  if (startStr && startStr > todayStr) {
    const err = new Error("From date cannot be in the future.");
    err.status = 400;
    throw err;
  }
  if (rawEndStr && rawEndStr > todayStr) {
    const err = new Error("To date cannot be in the future.");
    err.status = 400;
    throw err;
  }
  const endStr = rawEndStr;
  if (startStr && endStr && startStr > endStr) {
    const err = new Error("Invalid date range: From date must be on or before To date.");
    err.status = 400;
    throw err;
  }
  const rawDays = input?.market_days !== void 0 && input?.market_days !== null && input?.market_days !== "" ? Number(input.market_days) : void 0;
  const validDays = rawDays !== void 0 && Number.isFinite(rawDays) && rawDays >= 1 ? Math.floor(rawDays) : void 0;
  let dates;
  if (Array.isArray(input?.resolved_dates) && input.resolved_dates.length > 0) {
    const clean = Array.from(
      new Set(input.resolved_dates.filter((d) => isValidDateString(d)))
    ).sort();
    dates = clean.slice(-MAX_MARKET_DAYS);
    if (dates.length === 0) {
      dates = getLastMarketDays(validDays ?? input?.fallback_days ?? 1, endStr || input?.fallback_end_date);
    }
  } else if (hasStart && hasEnd) {
    dates = getMarketDaysInRange(startStr, endStr);
  } else if (hasStart) {
    dates = getMarketDaysInRange(startStr, todayStr);
    if (validDays && dates.length > validDays) {
      dates = dates.slice(0, validDays);
    }
  } else if (hasEnd) {
    dates = getLastMarketDays(validDays ?? input?.fallback_days ?? 1, endStr);
  } else {
    dates = getLastMarketDays(validDays ?? input?.fallback_days ?? 1, input?.fallback_end_date);
  }
  return {
    start_date: dates[0],
    end_date: dates[dates.length - 1],
    market_days: dates.length,
    dates,
    label: formatMarketWindowLabel(dates)
  };
}
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
}
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function generateSessionCandles(inst, scenario = "trending_bull", marketDate, startPriceOverride, includeDateInTime = false) {
  const tradeDate = isValidDateString(marketDate) ? marketDate.trim() : getLatestMarketDay();
  const seedKey = `${inst.symbol}:${scenario}:${tradeDate}`;
  const rand = seededRandom(hashString(seedKey));
  const bars = 72;
  const candles = [];
  let price = startPriceOverride && Number.isFinite(startPriceOverride) && startPriceOverride > 5 ? startPriceOverride * (0.9965 + rand() * 7e-3) : inst.base_price * (0.985 + rand() * 0.03);
  const tick = (v) => Math.round(v / 0.05) * 0.05;
  const r22 = (v) => Math.round(v * 100) / 100;
  const symbolBias = hashString(inst.symbol) % 7 / 10 - 0.15;
  const dayFactor = 0.72 + hashString(`${tradeDate}:${inst.symbol}`) % 65 / 100;
  const dayDriftNudge = (hashString(tradeDate) % 11 - 5) / 1e4 * 0.8;
  for (let i = 0; i < bars; i++) {
    const minutes = 9 * 60 + 15 + i * 5;
    const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
    const mm = String(minutes % 60).padStart(2, "0");
    const hhmm = `${hh}:${mm}`;
    const time = includeDateInTime ? `${tradeDate} ${hhmm}` : hhmm;
    let drift = 0;
    let volMult = 1;
    if (scenario === "trending_bull") {
      drift = (i < 4 ? 4e-4 : i < 36 ? 55e-5 + symbolBias * 4e-4 : 25e-5) * dayFactor + dayDriftNudge;
      volMult = i < 6 ? 1.8 : i >= 4 && i <= 18 ? 1.45 : i >= 54 ? 1.3 : 0.9;
    } else if (scenario === "trending_bear") {
      drift = (i < 4 ? -3e-4 : i < 40 ? -55e-5 - Math.abs(symbolBias) * 25e-5 : -2e-4) * dayFactor + dayDriftNudge;
      volMult = i < 6 ? 1.9 : i >= 6 && i <= 20 ? 1.5 : 0.95;
    } else if (scenario === "breakout_rally") {
      drift = (i < 10 ? i % 2 === 0 ? 3e-4 : -25e-5 : i < 34 ? 95e-5 + symbolBias * 3e-4 : -1e-4) * dayFactor + dayDriftNudge;
      volMult = i >= 10 && i <= 26 ? 2.1 : i < 6 ? 1.5 : 0.85;
    } else {
      drift = Math.sin(i * 0.45 + hashString(tradeDate) % 6) * 55e-5 * dayFactor + dayDriftNudge * 0.5;
      volMult = 0.72 + rand() * 0.35;
    }
    const noise = (rand() - 0.49) * inst.volatility * (scenario === "breakout_rally" ? 1.3 : 1);
    const open = tick(price);
    const close = tick(Math.max(5, open * (1 + drift + noise)));
    const wickUp = Math.abs((rand() * 0.7 + 0.15) * inst.volatility * open);
    const wickDn = Math.abs((rand() * 0.7 + 0.15) * inst.volatility * open);
    const high = tick(Math.max(open, close) + wickUp);
    const low = tick(Math.max(1, Math.min(open, close) - wickDn));
    const volume = Math.round(inst.avg_volume * volMult * (0.65 + rand() * 0.85));
    candles.push({
      time,
      date: tradeDate,
      open: r22(open),
      high: r22(high),
      low: r22(low),
      close: r22(close),
      volume
    });
    price = close;
  }
  return candles;
}
function generateMultiDayCandles(inst, scenario = "trending_bull", window) {
  const resolved = window && window.dates.length ? window : resolveMarketWindow({ market_days: 1 });
  const multiDay = resolved.dates.length > 1;
  const all = [];
  let prevClose;
  for (const tradeDate of resolved.dates) {
    const dayBars = generateSessionCandles(inst, scenario, tradeDate, prevClose, multiDay);
    if (dayBars.length) {
      prevClose = dayBars[dayBars.length - 1].close;
      all.push(...dayBars);
    }
  }
  return all;
}
function findInstrument(symbol) {
  return NSE_UNIVERSE.find((i) => i.symbol.toUpperCase() === symbol.toUpperCase());
}

// server/pythonRunner.ts
import { execFile } from "child_process";
import path from "path";
var ALLOWED_SCRIPTS = /* @__PURE__ */ new Set([
  "goal_planner.py",
  "intraday_scanner.py",
  "backtest_engine.py",
  "optimizer_montecarlo.py",
  "strategy_arena.py",
  "portfolio_analytics.py",
  "custom_runner.py"
]);
var PYTHON_DIR = path.resolve(process.cwd(), "python");
var PYTHON_BIN = process.platform === "win32" ? "python" : "python3";
var SENSITIVE_ENV_PREFIXES = ["SQL_", "UPSTOX_", "TELEGRAM_", "FIREBASE_"];
var SENSITIVE_ENV_KEYS = /* @__PURE__ */ new Set([
  "CREDENTIALS_ENCRYPTION_KEY",
  "JWT_SECRET",
  "MSSQL_CONNECTION_STRING",
  "GEMINI_API_KEY",
  "DATABASE_URL"
]);
function buildPythonEnv(scriptName) {
  if (scriptName !== "custom_runner.py") {
    return void 0;
  }
  const cleanEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (SENSITIVE_ENV_KEYS.has(k)) continue;
    if (SENSITIVE_ENV_PREFIXES.some((prefix) => k.startsWith(prefix))) continue;
    cleanEnv[k] = v;
  }
  cleanEnv.PYTHONDONTWRITEBYTECODE = "1";
  return cleanEnv;
}
function runPythonJson(scriptName, payload, timeoutMs = 2e4) {
  if (!ALLOWED_SCRIPTS.has(scriptName)) {
    return Promise.reject(new Error(`Disallowed script: ${scriptName}`));
  }
  const scriptPath = path.resolve(PYTHON_DIR, scriptName);
  if (!scriptPath.startsWith(PYTHON_DIR + path.sep)) {
    return Promise.reject(new Error("Invalid script path"));
  }
  return new Promise((resolve, reject) => {
    const child = execFile(
      PYTHON_BIN,
      [scriptPath],
      {
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        env: buildPythonEnv(scriptName)
      },
      (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr?.trim() || error.message));
        }
        try {
          const parsed = JSON.parse(stdout);
          resolve(parsed);
        } catch (parseErr) {
          reject(new Error(`Invalid JSON from ${scriptName}: ${parseErr.message}`));
        }
      }
    );
    if (child.stdin) {
      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    }
  });
}

// server/telegramService.ts
import { desc, eq as eq2 } from "drizzle-orm";
var runtimeBotToken = "";
var runtimeChatId = "";
var pollTimer = null;
var commandHandler = null;
function maskBotToken(tok) {
  if (!tok || tok.length < 10) return tok ? "\u2022\u2022\u2022\u2022\u2022\u2022" : "";
  return `${tok.slice(0, 6)}\u2022\u2022\u2022\u2022${tok.slice(-4)}`;
}
async function ensureIntegrationRow() {
  await db.insert(integrationState).values({ id: 1, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoNothing({ target: integrationState.id });
}
function setTelegramCommandHandler(fn) {
  commandHandler = fn;
}
async function getTelegramStatus() {
  await ensureIntegrationRow();
  const [row] = await db.select().from(integrationState).where(eq2(integrationState.id, 1));
  const logs = await db.select().from(telegramLogs).orderBy(desc(telegramLogs.id)).limit(30);
  return {
    configured: Boolean(runtimeBotToken && runtimeChatId),
    has_bot_token: Boolean(runtimeBotToken),
    bot_token_masked: maskBotToken(runtimeBotToken),
    chat_id_masked: runtimeChatId ? `\u2022\u2022\u2022\u2022${runtimeChatId.slice(-4)}` : "",
    polling_active: Boolean(pollTimer),
    last_update_id: Number(row?.telegramLastUpdateId ?? 0),
    logs: logs.map(serializeTelegramLog)
  };
}
async function updateTelegramConfig(botToken, chatId, replace = false) {
  if (replace) {
    runtimeBotToken = typeof botToken === "string" ? botToken.trim() : "";
    runtimeChatId = typeof chatId === "string" ? chatId.trim() : "";
    if ((!runtimeBotToken || !runtimeChatId) && pollTimer) {
      await stopTelegramPolling();
    }
    return getTelegramStatus();
  }
  if (typeof botToken === "string" && botToken.trim()) {
    runtimeBotToken = botToken.trim();
  }
  if (typeof chatId === "string" && chatId.trim()) {
    runtimeChatId = chatId.trim();
  }
  return getTelegramStatus();
}
async function sendTelegramAlert(text2, eventType = "ALERT") {
  if (!runtimeBotToken || !runtimeChatId) {
    await logTelegram("OUT", eventType, text2, "skipped_not_configured");
    return { ok: false, error: "Telegram bot token or chat ID not configured in server secrets." };
  }
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/sendMessage`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: runtimeChatId,
        text: text2,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(8e3)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      await logTelegram("OUT", eventType, text2, `error:${data.description || resp.status}`);
      return { ok: false, error: data.description || `HTTP ${resp.status}` };
    }
    await logTelegram("OUT", eventType, text2, "sent");
    return { ok: true };
  } catch (err) {
    await logTelegram("OUT", eventType, text2, "network_error");
    return { ok: false, error: err.message };
  }
}
async function pollTelegramOnce() {
  if (!runtimeBotToken || !runtimeChatId || !commandHandler) return 0;
  await ensureIntegrationRow();
  const [row] = await db.select({ lastUpdateId: integrationState.telegramLastUpdateId }).from(integrationState).where(eq2(integrationState.id, 1));
  const offset = Number(row?.lastUpdateId ?? 0) + 1;
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/getUpdates?offset=${offset}&timeout=1&limit=10`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6e3) });
    if (!resp.ok) return 0;
    const data = await resp.json();
    if (!data.ok || !Array.isArray(data.result)) return 0;
    let processed = 0;
    for (const upd of data.result) {
      await db.update(integrationState).set({ telegramLastUpdateId: upd.update_id, updatedAt: /* @__PURE__ */ new Date() }).where(eq2(integrationState.id, 1));
      const chatId = String(upd.message?.chat?.id ?? "");
      const rawText = (upd.message?.text || "").trim();
      if (chatId !== runtimeChatId || !rawText.startsWith("/")) {
        continue;
      }
      const [cmdRaw, ...rest] = rawText.split(/\s+/);
      const cmd = cmdRaw.toLowerCase().split("@")[0];
      const args = rest.join(" ");
      await logTelegram("IN", cmd, rawText, "authorized");
      const reply = await commandHandler(cmd, args);
      await sendTelegramAlert(reply, `REPLY:${cmd}`);
      processed += 1;
    }
    return processed;
  } catch {
    return 0;
  }
}
async function startTelegramPolling() {
  if (pollTimer) return getTelegramStatus();
  if (!runtimeBotToken || !runtimeChatId) {
    throw new Error("Configure Telegram Bot Token and Chat ID first.");
  }
  pollTimer = setInterval(() => {
    void pollTelegramOnce();
  }, 5e3);
  await ensureIntegrationRow();
  await db.update(integrationState).set({ telegramPollingActive: true, updatedAt: /* @__PURE__ */ new Date() }).where(eq2(integrationState.id, 1));
  return getTelegramStatus();
}
async function stopTelegramPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  await ensureIntegrationRow();
  await db.update(integrationState).set({ telegramPollingActive: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq2(integrationState.id, 1));
  return getTelegramStatus();
}
async function testSimulateTelegramCommand(rawText) {
  if (!commandHandler) throw new Error("Command handler not initialized");
  const [cmdRaw, ...rest] = rawText.trim().split(/\s+/);
  const cmd = (cmdRaw.startsWith("/") ? cmdRaw : `/${cmdRaw}`).toLowerCase();
  const args = rest.join(" ");
  await logTelegram("IN", cmd, `${cmd}${args ? " " + args : ""}`, "simulated_ui");
  const reply = await commandHandler(cmd, args);
  await logTelegram("OUT", `REPLY:${cmd}`, reply, "local_preview");
  return { command: cmd, reply };
}

// server/upstoxService.ts
import crypto from "crypto";
import { eq as eq3 } from "drizzle-orm";
var runtimeAccessToken = "";
var runtimeApiKey = "";
var runtimeApiSecret = "";
var runtimeRedirectUri = "";
function getUpstoxRuntimeAccessToken() {
  return runtimeAccessToken;
}
function maskToken(tok) {
  if (!tok || tok.length < 16) return tok ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : "";
  return `${tok.slice(0, 6)}\u2022\u2022\u2022\u2022${tok.slice(-4)}`;
}
function decodeJwtMeta(tok) {
  if (!tok) return { userId: "", expIso: "", expired: true, remainingMinutes: 0 };
  try {
    const parts = tok.split(".");
    if (parts.length < 2) return { userId: "", expIso: "", expired: false, remainingMinutes: 0 };
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const expMs = typeof payload.exp === "number" ? payload.exp * 1e3 : 0;
    const nowMs = Date.now();
    const expired = expMs > 0 && expMs <= nowMs;
    const remainingMinutes = expMs > 0 ? Math.max(0, Math.round((expMs - nowMs) / 6e4)) : 0;
    return {
      userId: String(payload.sub || ""),
      expIso: expMs > 0 ? new Date(expMs).toISOString() : "",
      expired,
      remainingMinutes
    };
  } catch {
    return { userId: "", expIso: "", expired: false, remainingMinutes: 0 };
  }
}
async function ensureIntegrationRow2() {
  await db.insert(integrationState).values({ id: 1, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoNothing({ target: integrationState.id });
}
async function saveTokenMetadata(status, userIdOverride) {
  await ensureIntegrationRow2();
  const meta = decodeJwtMeta(runtimeAccessToken);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  await db.update(integrationState).set({
    upstoxUserId: userIdOverride || meta.userId,
    upstoxTokenMasked: maskToken(runtimeAccessToken),
    upstoxTokenExp: meta.expIso,
    upstoxLastStatus: status,
    upstoxLastChecked: nowIso,
    updatedAt: /* @__PURE__ */ new Date()
  }).where(eq3(integrationState.id, 1));
}
async function getUpstoxStatus() {
  await ensureIntegrationRow2();
  const [row] = await db.select().from(integrationState).where(eq3(integrationState.id, 1));
  const meta = decodeJwtMeta(runtimeAccessToken);
  return {
    paper_trading_only: true,
    has_token: Boolean(runtimeAccessToken),
    token_masked: maskToken(runtimeAccessToken),
    has_api_key: Boolean(runtimeApiKey),
    has_api_secret: Boolean(runtimeApiSecret),
    redirect_uri: runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/callback` : ""),
    notifier_webhook_url: process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/notifier` : "/api/upstox/notifier",
    user_id: String(row?.upstoxUserId || meta.userId || ""),
    token_exp: meta.expIso || String(row?.upstoxTokenExp || ""),
    token_expired: !runtimeAccessToken || meta.expired,
    remaining_minutes: meta.remainingMinutes,
    last_status: String(row?.upstoxLastStatus || "unverified"),
    last_checked: String(row?.upstoxLastChecked || "")
  };
}
async function updateUpstoxRuntimeConfig(input) {
  if (input.replace) {
    runtimeAccessToken = typeof input.access_token === "string" ? input.access_token.trim() : "";
    runtimeApiKey = typeof input.api_key === "string" ? input.api_key.trim() : "";
    runtimeApiSecret = typeof input.api_secret === "string" ? input.api_secret.trim() : "";
    runtimeRedirectUri = typeof input.redirect_uri === "string" ? input.redirect_uri.trim() : "";
    await saveTokenMetadata(runtimeAccessToken ? "synced_from_db" : "not_configured");
    return getUpstoxStatus();
  }
  if (typeof input.access_token === "string" && input.access_token.trim()) {
    runtimeAccessToken = input.access_token.trim();
  }
  if (typeof input.api_key === "string") {
    runtimeApiKey = input.api_key.trim();
  }
  if (typeof input.api_secret === "string" && input.api_secret.trim()) {
    runtimeApiSecret = input.api_secret.trim();
  }
  if (typeof input.redirect_uri === "string") {
    runtimeRedirectUri = input.redirect_uri.trim();
  }
  await saveTokenMetadata("updated_in_memory");
  return getUpstoxStatus();
}
async function createOAuthLoginUrl(customRedirectUri) {
  if (!runtimeApiKey) {
    throw new Error("Set your Upstox API Key (client_id) first to generate an OAuth login URL.");
  }
  const redirectUri = customRedirectUri?.trim() || runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/callback` : "");
  if (!redirectUri) {
    throw new Error("Redirect URI is required for Upstox OAuth login.");
  }
  const state = crypto.randomBytes(16).toString("hex");
  await ensureIntegrationRow2();
  await db.update(integrationState).set({ upstoxPendingOauthState: state, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(integrationState.id, 1));
  const url = new URL("https://api.upstox.com/v2/login/authorization/dialog");
  url.searchParams.set("client_id", runtimeApiKey);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  return { loginUrl: url.toString(), state, redirectUri };
}
async function exchangeUpstoxAuthCode(code, state, customRedirectUri) {
  if (!runtimeApiKey || !runtimeApiSecret) {
    throw new Error("Upstox API Key and API Secret are required to exchange an authorization code.");
  }
  await ensureIntegrationRow2();
  const [row] = await db.select({ pendingState: integrationState.upstoxPendingOauthState }).from(integrationState).where(eq3(integrationState.id, 1));
  if (state && row?.pendingState && state !== row.pendingState) {
    throw new Error("OAuth state mismatch. Please restart the login flow.");
  }
  const redirectUri = customRedirectUri?.trim() || runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/callback` : "");
  const body = new URLSearchParams({
    code: code.trim(),
    client_id: runtimeApiKey,
    client_secret: runtimeApiSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code"
  });
  const resp = await fetch("https://api.upstox.com/v2/login/authorization/token", {
    method: "POST",
    headers: {
      accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body,
    signal: AbortSignal.timeout(12e3)
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    const errMsg = data.message || data.errors?.[0]?.message || `Upstox token exchange failed (${resp.status})`;
    await saveTokenMetadata("exchange_failed");
    throw new Error(errMsg);
  }
  runtimeAccessToken = data.access_token;
  await db.update(integrationState).set({ upstoxPendingOauthState: "", updatedAt: /* @__PURE__ */ new Date() }).where(eq3(integrationState.id, 1));
  await saveTokenMetadata("connected_oauth", data.user_id);
  return getUpstoxStatus();
}
async function requestUpstoxAccessTokenV3() {
  if (!runtimeApiKey || !runtimeApiSecret) {
    throw new Error("Upstox API Key and API Secret are required to send a v3 Access Token Request.");
  }
  const url = `https://api.upstox.com/v3/login/auth/token/request/${encodeURIComponent(runtimeApiKey)}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ client_secret: runtimeApiSecret }),
    signal: AbortSignal.timeout(12e3)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = data.message || data.errors?.[0]?.message || `Upstox v3 token request failed (${resp.status})`;
    throw new Error(errMsg);
  }
  await saveTokenMetadata("awaiting_v3_approval");
  return {
    ok: true,
    message: "Approval request sent via Upstox push/WhatsApp notification. Once approved, Upstox will deliver the token to your Notifier Webhook.",
    data: data.data || {}
  };
}
async function acceptNotifierWebhookToken(payload) {
  const tok = typeof payload.access_token === "string" ? payload.access_token.trim() : "";
  const userId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
  if (!tok || tok.length < 20) {
    return false;
  }
  runtimeAccessToken = tok;
  await saveTokenMetadata("connected_v3_webhook", userId || void 0);
  return true;
}
async function verifyUpstoxTokenHealth() {
  if (!runtimeAccessToken) {
    await saveTokenMetadata("missing_token");
    return {
      ok: false,
      reason: "No Upstox access token configured. Use Auto-Generate (v3) or OAuth Login (v2).",
      status: await getUpstoxStatus()
    };
  }
  const meta = decodeJwtMeta(runtimeAccessToken);
  if (meta.expired) {
    await saveTokenMetadata("expired");
    return {
      ok: false,
      reason: `Token expired at ${meta.expIso}. Request a fresh daily token.`,
      status: await getUpstoxStatus()
    };
  }
  try {
    const resp = await fetch("https://api.upstox.com/v2/user/profile", {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(1e4)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.status === "error") {
      await saveTokenMetadata("invalid_or_expired");
      return {
        ok: false,
        reason: data.errors?.[0]?.message || `Upstox returned HTTP ${resp.status}`,
        status: await getUpstoxStatus()
      };
    }
    await saveTokenMetadata("connected_live", data.data?.user_id);
    return {
      ok: true,
      profile: { user_id: data.data?.user_id, user_name: data.data?.user_name },
      status: await getUpstoxStatus()
    };
  } catch (err) {
    await saveTokenMetadata("network_error");
    return {
      ok: false,
      reason: `Network error reaching Upstox: ${err.message}`,
      status: await getUpstoxStatus()
    };
  }
}
async function fetchUpstoxLiveLtps(symbols) {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) return null;
  const targets = symbols && symbols.length > 0 ? NSE_UNIVERSE.filter((i) => symbols.includes(i.symbol)) : NSE_UNIVERSE;
  if (!targets.length) return null;
  const keys = targets.map((i) => i.instrument_key).join(",");
  const url = `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${encodeURIComponent(keys)}`;
  try {
    const resp = await fetch(url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(5e3)
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    if (!json.data) return null;
    const map = {};
    for (const entry of Object.values(json.data)) {
      const match = targets.find((i) => i.instrument_key === entry.instrument_token);
      if (match && typeof entry.last_price === "number" && entry.last_price > 0) {
        map[match.symbol] = entry.last_price;
      }
    }
    return Object.keys(map).length > 0 ? map : null;
  } catch {
    return null;
  }
}
async function authorizeUpstoxWsFeedV3() {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) {
    return { ok: false, reason: "Upstox access token is missing or expired." };
  }
  try {
    const resp = await fetch("https://api.upstox.com/v3/feed/market-data-feed/authorize", {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(6e3)
    });
    const json = await resp.json().catch(() => ({}));
    const uri = json.data?.authorized_redirect_uri || json.data?.authorizedRedirectUri;
    if (!resp.ok || !uri) {
      return { ok: false, reason: json.errors?.[0]?.message || `HTTP ${resp.status}` };
    }
    return { ok: true, authorized_redirect_uri: uri };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
function hasActiveUpstoxToken() {
  return Boolean(runtimeAccessToken && !decodeJwtMeta(runtimeAccessToken).expired);
}
var holidaySyncPromise = null;
var HOLIDAY_TTL_MS = 6 * 60 * 60 * 1e3;
var lastHolidayFetchMs = 0;
async function syncUpstoxHolidays(force = false) {
  if (!force && lastHolidayFetchMs > 0 && Date.now() - lastHolidayFetchMs < HOLIDAY_TTL_MS) {
    return;
  }
  if (holidaySyncPromise && !force) {
    return holidaySyncPromise;
  }
  holidaySyncPromise = (async () => {
    try {
      const headers = { accept: "application/json" };
      if (runtimeAccessToken) {
        headers["Authorization"] = `Bearer ${runtimeAccessToken}`;
      }
      const resp = await fetch("https://api.upstox.com/v2/market/holidays", {
        headers,
        signal: AbortSignal.timeout(6e3)
      });
      if (!resp.ok) return;
      const json = await resp.json().catch(() => ({}));
      if (!Array.isArray(json.data)) return;
      const closed = [];
      const specialOpen = [];
      const descriptions = {};
      for (const item of json.data) {
        if (!isValidDateString(item.date)) continue;
        const closedEx = Array.isArray(item.closed_exchanges) ? item.closed_exchanges : [];
        const openEx = Array.isArray(item.open_exchanges) ? item.open_exchanges.map((o) => String(o?.exchange || "")).filter(Boolean) : [];
        if (closedEx.includes("NSE") && !openEx.includes("NSE")) {
          closed.push(item.date);
          descriptions[item.date] = `${item.description || "Holiday"} (NSE Closed)`;
        } else if (item.holiday_type === "SPECIAL_TIMING" || openEx.includes("NSE")) {
          specialOpen.push(item.date);
          descriptions[item.date] = `${item.description || "Special Session"} (NSE Open)`;
        }
      }
      setUpstoxMarketCalendar(closed, specialOpen, descriptions);
      lastHolidayFetchMs = Date.now();
    } catch {
    } finally {
      holidaySyncPromise = null;
    }
  })();
  return holidaySyncPromise;
}
var histCandleCache = /* @__PURE__ */ new Map();
var HIST_CACHE_TTL_MS = 5 * 60 * 1e3;
function addCalendarDays(dateStr, deltaDays) {
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}
async function fetchUpstoxTradingDates(input) {
  await syncUpstoxHolidays();
  const todayIst = getIstTodayString();
  const hasStart = isValidDateString(input?.start_date);
  const hasEnd = isValidDateString(input?.end_date);
  const startStr = hasStart ? String(input.start_date).trim() : "";
  const rawEndStr = hasEnd ? String(input.end_date).trim() : "";
  if (startStr && startStr > todayIst) {
    const err = new Error("From date cannot be in the future.");
    err.status = 400;
    throw err;
  }
  if (rawEndStr && rawEndStr > todayIst) {
    const err = new Error("To date cannot be in the future.");
    err.status = 400;
    throw err;
  }
  const endCap = rawEndStr || todayIst;
  if (startStr && endCap && startStr > endCap) {
    const err = new Error("Invalid date range: From date must be on or before To date.");
    err.status = 400;
    throw err;
  }
  const rawDays = input?.market_days !== void 0 && input?.market_days !== null && input?.market_days !== "" ? Number(input.market_days) : void 0;
  const requestedDays = rawDays !== void 0 && Number.isFinite(rawDays) && rawDays >= 1 ? Math.max(1, Math.min(60, Math.floor(rawDays))) : input?.fallback_days ? Math.max(1, Math.min(60, input.fallback_days)) : 1;
  if (hasActiveUpstoxToken()) {
    try {
      const benchKey = NSE_UNIVERSE[0].instrument_key;
      const lookbackFrom = startStr || addCalendarDays(endCap, -Math.max(20, requestedDays * 2 + 20));
      const dayUrl = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(benchKey)}/day/${endCap}/${lookbackFrom}`;
      const resp = await fetch(dayUrl, {
        headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
        signal: AbortSignal.timeout(7e3)
      });
      const dateSet = /* @__PURE__ */ new Set();
      if (resp.ok) {
        const json = await resp.json().catch(() => ({}));
        for (const c of json.data?.candles || []) {
          const d = typeof c?.[0] === "string" ? c[0].slice(0, 10) : "";
          if (isValidDateString(d)) dateSet.add(d);
        }
      }
      if (endCap >= todayIst) {
        const intra = await fetchUpstoxIntradayCandles(benchKey);
        if (intra && intra.length > 0 && isValidDateString(intra[0].date)) {
          dateSet.add(intra[0].date);
        }
      }
      if (dateSet.size > 0) {
        let sorted = Array.from(dateSet).sort();
        if (startStr) {
          sorted = sorted.filter((d) => d >= startStr && d <= endCap);
          if (!hasEnd && rawDays && sorted.length > requestedDays) {
            sorted = sorted.slice(0, requestedDays);
          }
        } else {
          sorted = sorted.filter((d) => d <= endCap).slice(-requestedDays);
        }
        if (sorted.length > 0) {
          return {
            window: resolveMarketWindow({
              ...input,
              resolved_dates: sorted
            }),
            calendar_source: "upstox_historical"
          };
        }
        if (startStr && hasEnd) {
          const err = new Error(`No NSE trading days returned by Upstox between ${startStr} and ${endCap}.`);
          err.status = 400;
          throw err;
        }
      }
    } catch (err) {
      if (err && typeof err === "object" && "status" in err && err.status === 400) {
        throw err;
      }
    }
  }
  const window = resolveMarketWindow(input);
  const calInfo = getUpstoxCalendarInfo();
  return {
    window,
    calendar_source: calInfo.synced ? "upstox_holidays" : "weekday_fallback"
  };
}
async function fetchUpstoxIntradayCandles(instrumentKey) {
  if (!hasActiveUpstoxToken()) return null;
  const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/1minute`;
  try {
    const resp = await fetch(url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9e3)
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length < 5) return null;
    const chron = [...raw].reverse();
    const out = [];
    for (let i = 0; i < chron.length; i += 5) {
      const slice = chron.slice(i, i + 5);
      if (!slice.length) continue;
      const rawTs = String(slice[0][0] || "");
      const d = rawTs.slice(0, 10);
      const t = rawTs.includes("T") ? rawTs.split("T")[1].slice(0, 5) : rawTs.slice(11, 16) || rawTs.slice(0, 5);
      out.push({
        time: t,
        date: isValidDateString(d) ? d : getIstTodayString(),
        open: slice[0][1],
        high: Math.max(...slice.map((c) => c[2])),
        low: Math.min(...slice.map((c) => c[3])),
        close: slice[slice.length - 1][4],
        volume: slice.reduce((acc, c) => acc + c[5], 0)
      });
    }
    return out.length >= 2 ? out : null;
  } catch {
    return null;
  }
}
async function fetchUpstoxChunk5m(instrumentKey, fromDate, toDate) {
  const v3Url = `https://api.upstox.com/v3/historical-candle/${encodeURIComponent(instrumentKey)}/minutes/5/${toDate}/${fromDate}`;
  try {
    const resp = await fetch(v3Url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9e3)
    });
    if (resp.ok) {
      const json = await resp.json();
      const raw = json.data?.candles;
      if (Array.isArray(raw) && raw.length > 0) {
        return [...raw].reverse().map((c) => {
          const iso = String(c[0] || "");
          const date = iso.slice(0, 10);
          const hhmm = iso.includes("T") ? iso.split("T")[1].slice(0, 5) : "09:15";
          return {
            date,
            hhmm,
            iso,
            open: Number(c[1]),
            high: Number(c[2]),
            low: Number(c[3]),
            close: Number(c[4]),
            volume: Number(c[5] || 0)
          };
        }).filter((c) => isValidDateString(c.date) && c.date >= fromDate && c.date <= toDate);
      }
    }
  } catch {
  }
  const v2Url = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(instrumentKey)}/1minute/${toDate}/${fromDate}`;
  try {
    const resp = await fetch(v2Url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9e3)
    });
    if (!resp.ok) return [];
    const json = await resp.json();
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    const chron = [...raw].reverse();
    const buckets = /* @__PURE__ */ new Map();
    for (const bar of chron) {
      const iso = String(bar[0] || "");
      const d = iso.slice(0, 10);
      if (!isValidDateString(d) || d < fromDate || d > toDate) continue;
      const hm = iso.includes("T") ? iso.split("T")[1].slice(0, 5) : "09:15";
      const [hh, mm] = hm.split(":").map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
      const bucketMin = Math.floor(mm / 5) * 5;
      const key = `${d}T${String(hh).padStart(2, "0")}:${String(bucketMin).padStart(2, "0")}`;
      const list = buckets.get(key) || [];
      list.push(bar);
      buckets.set(key, list);
    }
    const out = [];
    for (const [key, slice] of Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      const [d, hm] = key.split("T");
      out.push({
        date: d,
        hhmm: hm,
        iso: key,
        open: Number(slice[0][1]),
        high: Math.max(...slice.map((c) => Number(c[2]))),
        low: Math.min(...slice.map((c) => Number(c[3]))),
        close: Number(slice[slice.length - 1][4]),
        volume: slice.reduce((acc, c) => acc + Number(c[5] || 0), 0)
      });
    }
    return out;
  } catch {
    return [];
  }
}
async function fetchUpstoxHistorical5mCandles(instrumentKey, fromDate, toDate) {
  if (!hasActiveUpstoxToken()) return null;
  if (!isValidDateString(fromDate) || !isValidDateString(toDate) || fromDate > toDate) return null;
  const cacheKey = `${instrumentKey}:${fromDate}:${toDate}`;
  const cached = histCandleCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < HIST_CACHE_TTL_MS) {
    return cached.candles;
  }
  const chunks = [];
  let cursor = fromDate;
  while (cursor <= toDate && chunks.length < 6) {
    const candidateEnd = addCalendarDays(cursor, 24);
    const chunkEnd = candidateEnd < toDate ? candidateEnd : toDate;
    chunks.push({ from: cursor, to: chunkEnd });
    cursor = addCalendarDays(chunkEnd, 1);
  }
  const combined = [];
  const seenKey = /* @__PURE__ */ new Set();
  for (const ch of chunks) {
    const rows = await fetchUpstoxChunk5m(instrumentKey, ch.from, ch.to);
    for (const r of rows) {
      const k = `${r.date} ${r.hhmm}`;
      if (seenKey.has(k)) continue;
      seenKey.add(k);
      combined.push(r);
    }
  }
  const todayIst = getIstTodayString();
  if (toDate >= todayIst) {
    const intra = await fetchUpstoxIntradayCandles(instrumentKey);
    if (intra && intra.length > 0) {
      for (const bar of intra) {
        const d = bar.date || todayIst;
        if (d < fromDate || d > toDate) continue;
        const hhmm = bar.time.length > 5 ? bar.time.slice(-5) : bar.time;
        const k = `${d} ${hhmm}`;
        if (seenKey.has(k)) continue;
        seenKey.add(k);
        combined.push({
          date: d,
          hhmm,
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
          volume: bar.volume
        });
      }
    }
  }
  if (combined.length === 0) return null;
  combined.sort((a, b) => `${a.date} ${a.hhmm}`.localeCompare(`${b.date} ${b.hhmm}`));
  const uniqueDates = new Set(combined.map((c) => c.date));
  const multiDay = uniqueDates.size > 1;
  const candles = combined.map((c) => ({
    time: multiDay ? `${c.date} ${c.hhmm}` : c.hhmm,
    date: c.date,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume
  }));
  if (histCandleCache.size > 200) {
    const firstKey = histCandleCache.keys().next().value;
    if (firstKey) histCandleCache.delete(firstKey);
  }
  histCandleCache.set(cacheKey, { ts: Date.now(), candles });
  return candles;
}

// server/paperEngine.ts
var PAPER_TRADING_ONLY = true;
var sseListeners = /* @__PURE__ */ new Set();
function subscribeEvents(fn) {
  sseListeners.add(fn);
  return () => sseListeners.delete(fn);
}
function broadcast(event, payload) {
  for (const fn of sseListeners) {
    try {
      fn(event, payload);
    } catch {
    }
  }
}
var replayScenario = "trending_bull";
var replayWindow = resolveMarketWindow({ market_days: 1 });
var replayCalendarSource = "weekday_fallback";
var replayCursor = 24;
var replayPlaying = false;
var replaySpeed = 4;
var replayTimer = null;
var sessionCandlesCache = {};
var dataSourceLabel = "replay_snapshot";
var liveFeedActive = false;
var liveFeedIntervalMs = 1e3;
var liveFeedTimer = null;
var liveFeedInFlight = false;
var liveFeedTickCount = 0;
var liveFeedLastTickAt = "";
var liveFeedLastLatencyMs = 0;
var liveFeedStatus = "stopped";
var liveFeedLastError = "";
var lastAutoStepMs = 0;
function getLiveFeedStatus() {
  return {
    active: liveFeedActive,
    status: liveFeedStatus,
    interval_ms: liveFeedIntervalMs,
    tick_count: liveFeedTickCount,
    last_tick_at: liveFeedLastTickAt,
    latency_ms: liveFeedLastLatencyMs,
    last_error: liveFeedLastError,
    data_source: dataSourceLabel
  };
}
function rebuildReplayCache(scenario, window) {
  replayScenario = scenario;
  replayWindow = window && window.dates.length ? window : replayWindow;
  const next = {};
  for (const inst of NSE_UNIVERSE) {
    next[inst.symbol] = generateMultiDayCandles(inst, scenario, replayWindow);
  }
  sessionCandlesCache = next;
  dataSourceLabel = "replay_snapshot";
}
async function refreshReplayCalendarWindow() {
  const { window, calendar_source } = await fetchUpstoxTradingDates({
    market_days: replayWindow.market_days
  });
  replayCalendarSource = calendar_source;
  if (dataSourceLabel === "replay_snapshot") {
    rebuildReplayCache(replayScenario, window);
    broadcast("replay_tick", getReplayState());
  }
}
rebuildReplayCache("trending_bull", replayWindow);
function getVisibleCandlesMap() {
  const out = {};
  for (const inst of NSE_UNIVERSE) {
    const full = sessionCandlesCache[inst.symbol] || generateMultiDayCandles(inst, replayScenario, replayWindow);
    out[inst.symbol] = dataSourceLabel === "upstox_live" ? full : full.slice(0, Math.min(full.length, Math.max(8, replayCursor)));
  }
  return out;
}
function getFullCandles(symbol) {
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  return sessionCandlesCache[inst.symbol] || generateMultiDayCandles(inst, replayScenario, replayWindow);
}
function getVisibleCandles(symbol) {
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  const map = getVisibleCandlesMap();
  return map[inst.symbol] || [];
}
function getLatestPrice(symbol) {
  const arr = getVisibleCandles(symbol);
  if (!arr.length) {
    const inst = findInstrument(symbol);
    return inst ? inst.base_price : 1e3;
  }
  return arr[arr.length - 1].close;
}
function getReplayWindow() {
  return replayWindow;
}
function getReplayState() {
  const sample = sessionCandlesCache[NSE_UNIVERSE[0].symbol] || [];
  const totalBars = sample.length;
  const visibleLen = totalBars > 0 ? Math.min(totalBars, Math.max(1, replayCursor)) : 0;
  const currentBar = sample[visibleLen - 1] || sample[0];
  const isLive = dataSourceLabel === "upstox_live";
  const activeStart = replayWindow.start_date;
  const activeEnd = replayWindow.end_date;
  const activeDays = replayWindow.market_days;
  const activeDates = replayWindow.dates;
  const currentDate = currentBar?.date || activeEnd || getLatestMarketDay();
  const rawTime = currentBar?.time || "09:15";
  const windowLabel = isLive ? `${replayWindow.label} \xB7 Upstox` : replayWindow.label;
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
    speed: replaySpeed
  };
}
async function loadReplayScenario(scenario, startCursor = 24, userId, windowInput) {
  stopReplay();
  const hasExplicitWindow = windowInput && (windowInput.market_days !== void 0 && windowInput.market_days !== null && windowInput.market_days !== "" || Boolean(windowInput.start_date) || Boolean(windowInput.end_date));
  let nextWindow = replayWindow;
  if (hasExplicitWindow) {
    const resolved = await fetchUpstoxTradingDates({
      market_days: windowInput?.market_days,
      start_date: windowInput?.start_date,
      end_date: windowInput?.end_date,
      fallback_days: replayWindow.market_days,
      fallback_end_date: replayWindow.end_date
    });
    nextWindow = resolved.window;
    replayCalendarSource = resolved.calendar_source;
  } else if (replayCalendarSource === "weekday_fallback") {
    const resolved = await fetchUpstoxTradingDates({
      market_days: replayWindow.market_days,
      fallback_days: replayWindow.market_days
    });
    nextWindow = resolved.window;
    replayCalendarSource = resolved.calendar_source;
  }
  rebuildReplayCache(scenario, nextWindow);
  const totalBars = (sessionCandlesCache[NSE_UNIVERSE[0].symbol] || []).length || 72;
  replayCursor = Math.max(8, Math.min(totalBars, startCursor));
  await logDecision(
    "REPLAY_LOADED",
    "",
    null,
    `Loaded ${scenario.replace("_", " ")} (${nextWindow.label} \xB7 ${replayCalendarSource}) at bar ${replayCursor}/${totalBars}.`,
    "replay",
    userId
  );
  const state = getReplayState();
  broadcast("replay_tick", state);
  return state;
}
async function refreshLiveUpstoxMarketData(userId, windowInput) {
  if (!hasActiveUpstoxToken()) {
    return {
      usedLive: false,
      message: "Upstox token expired or unavailable. Continuing on Replay Snapshot (save token in Integrations)."
    };
  }
  const hasWindowArgs = Boolean(
    windowInput && (windowInput.market_days !== void 0 && windowInput.market_days !== null && windowInput.market_days !== "" || windowInput.start_date || windowInput.end_date)
  );
  const resolved = await fetchUpstoxTradingDates(
    hasWindowArgs ? { ...windowInput, fallback_days: replayWindow.market_days } : {
      market_days: replayWindow.market_days,
      start_date: replayWindow.start_date,
      end_date: replayWindow.end_date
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
      message: "Upstox returned no candles/quotes for this date range. Continuing on Replay Snapshot."
    };
  }
  const sampleDates = Array.from(
    new Set((sessionCandlesCache[NSE_UNIVERSE[0].symbol] || []).map((c) => c.date).filter(Boolean))
  ).sort();
  if (sampleDates.length > 0) {
    replayWindow = resolveMarketWindow({ resolved_dates: sampleDates });
    replayCalendarSource = "upstox_historical";
  }
  dataSourceLabel = "upstox_live";
  replayCursor = Math.max(...Object.values(sessionCandlesCache).map((c) => c.length));
  await evaluatePriceAlerts();
  await logDecision(
    "LIVE_SYNC",
    "",
    null,
    `Synced Upstox historical/live 5m candles (${loaded}/${NSE_UNIVERSE.length} stocks \xB7 ${replayWindow.label}).`,
    "live",
    userId
  );
  const state = getReplayState();
  broadcast("market_sync", { data_source: "upstox_live", loaded, state });
  return { usedLive: true, message: `Synced ${loaded} NSE stocks from Upstox (${replayWindow.label}).`, state };
}
function applyLiveLtpMap(ltps) {
  const nowTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-IN", { hour12: false, hour: "2-digit", minute: "2-digit" });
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
  dataSourceLabel = "upstox_live";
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
      liveFeedStatus = "waiting_for_token";
      liveFeedLastError = "Upstox token missing, expired, or market feed unreachable. Add a valid token in Integrations.";
      broadcast("live_tick", getLiveFeedStatus());
    } else {
      applyLiveLtpMap(ltps);
      liveFeedTickCount += 1;
      liveFeedLastTickAt = (/* @__PURE__ */ new Date()).toISOString();
      liveFeedStatus = "streaming";
      liveFeedLastError = "";
      await evaluatePriceAlerts();
      await evaluatePositionsOnBar();
      if (cfg.auto_trader_active && cfg.auto_data_mode === "live_upstox_paper" && Date.now() - lastAutoStepMs >= 4e3) {
        lastAutoStepMs = Date.now();
        await runAutoTraderStep(ownerId);
      }
      broadcast("live_tick", { ...getLiveFeedStatus(), ltps });
    }
  } catch (err) {
    liveFeedStatus = "error";
    liveFeedLastError = err.message;
  } finally {
    liveFeedInFlight = false;
    if (liveFeedActive) {
      liveFeedTimer = setTimeout(() => {
        void runLiveFeedCycle();
      }, liveFeedIntervalMs);
    }
  }
}
async function startLiveFeed(intervalMs, userId) {
  const uid = userId ?? await resolveOwnerUserId();
  const cfg = await getRiskConfig(uid);
  if (typeof intervalMs === "number" && Number.isFinite(intervalMs)) {
    liveFeedIntervalMs = Math.max(100, Math.min(1e4, Math.round(intervalMs)));
  } else {
    liveFeedIntervalMs = cfg.live_feed_interval_ms || 1e3;
  }
  if (liveFeedTimer) {
    clearTimeout(liveFeedTimer);
    liveFeedTimer = null;
  }
  liveFeedActive = true;
  liveFeedStatus = "streaming";
  liveFeedLastError = "";
  await db.update(riskConfigs).set({ liveFeedIntervalMs, updatedAt: /* @__PURE__ */ new Date() }).where(eq4(riskConfigs.userId, uid));
  broadcast("live_tick", getLiveFeedStatus());
  void runLiveFeedCycle();
  return getLiveFeedStatus();
}
function stopLiveFeed() {
  liveFeedActive = false;
  if (liveFeedTimer) {
    clearTimeout(liveFeedTimer);
    liveFeedTimer = null;
  }
  liveFeedStatus = "stopped";
  broadcast("live_tick", getLiveFeedStatus());
  return getLiveFeedStatus();
}
async function getTodayNetStats(userId) {
  const uid = userId ?? await resolveOwnerUserId();
  const trades = await db.select({
    netPnl: paperTrades.netPnl,
    grossPnl: paperTrades.grossPnl,
    totalCharges: paperTrades.totalCharges,
    closedAt: paperTrades.closedAt
  }).from(paperTrades).where(eq4(paperTrades.userId, uid)).orderBy(asc2(paperTrades.id));
  const positions = await db.select().from(paperPositions).where(eq4(paperPositions.userId, uid)).orderBy(asc2(paperPositions.id));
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
      p.direction,
      slippageBps
    );
    unrealizedNet += ch.net_pnl;
    deployedMargin += Number(p.entryPrice) * Number(p.qty) / Math.max(1, Number(p.leverage || 1));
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
    win_rate: trades.length ? Math.round(wins / trades.length * 1e3) / 10 : 0
  };
}
async function openPaperPosition(input) {
  const uid = input.userId ?? await resolveOwnerUserId();
  const cfg = await getRiskConfig(uid);
  if (cfg.kill_switch_active) {
    throw new Error("Risk Kill Switch is active. Reset it in Risk Rules before opening paper positions.");
  }
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) {
    throw new Error("Daily Goal Lock is active because your net profit target was achieved. Unlock to trade further.");
  }
  const [openCountRow] = await db.select({ cnt: count2() }).from(paperPositions).where(eq4(paperPositions.userId, uid));
  if (Number(openCountRow?.cnt ?? 0) >= Number(cfg.max_open_positions || 3)) {
    throw new Error(`Max open positions limit (${cfg.max_open_positions}) reached.`);
  }
  const inst = findInstrument(input.symbol);
  if (!inst) {
    throw new Error(`Unknown NSE symbol: ${input.symbol}`);
  }
  const [sectorRow] = await db.select({ cnt: count2() }).from(paperPositions).where(and(eq4(paperPositions.userId, uid), eq4(paperPositions.sector, inst.sector)));
  if (Number(sectorRow?.cnt ?? 0) >= Number(cfg.sector_cap || 2)) {
    throw new Error(`Sector exposure cap (${cfg.sector_cap}) reached for ${inst.sector}.`);
  }
  const baseEntry = input.entry_override && input.entry_override > 0 ? input.entry_override : getLatestPrice(inst.symbol);
  const slipFactor = Number(cfg.paper_slippage_bps || 5) / 1e4;
  const filledEntry = input.direction === "BUY" ? Math.round(baseEntry * (1 + slipFactor) * 100) / 100 : Math.round(baseEntry * (1 - slipFactor) * 100) / 100;
  const qty = Math.max(1, Math.floor(Number(input.qty)));
  const leverage = Math.max(1, Math.min(5, Number(input.leverage || 5)));
  const mode = input.mode || (dataSourceLabel === "upstox_live" ? "live" : "replay");
  const distToTarget = Math.abs(input.target_price - filledEntry);
  const trailingTrigger = input.trailing_trigger || (input.direction === "BUY" ? filledEntry + distToTarget * 0.55 : filledEntry - distToTarget * 0.55);
  const [inserted] = await db.insert(paperPositions).values({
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
    strategyTag: input.strategy_tag || "Multi-Strategy",
    rationale: input.rationale || "Manual bracket paper order.",
    openedAt: /* @__PURE__ */ new Date()
  }).returning();
  const msg = `PAPER ${input.direction} ${inst.symbol} x${qty} @ \u20B9${filledEntry.toFixed(2)} | Target \u20B9${Number(input.target_price).toFixed(2)} | SL \u20B9${Number(input.stop_loss).toFixed(2)} | Why: ${input.rationale || input.strategy_tag || "Strategy entry"}`;
  await logDecision(input.direction, inst.symbol, filledEntry, msg, mode, uid);
  void sendTelegramAlert(msg, "PAPER_ENTRY");
  broadcast("positions_updated", { action: "open", id: inserted.id });
  return serializePosition(inserted);
}
async function closePaperPosition(posId, exitPrice, exitReason, expectedUserId) {
  const cond = expectedUserId ? and(eq4(paperPositions.id, posId), eq4(paperPositions.userId, expectedUserId)) : eq4(paperPositions.id, posId);
  const [pos] = await db.select().from(paperPositions).where(cond);
  if (!pos) throw new Error("Position not found");
  const uid = pos.userId;
  const cfg = await getRiskConfig(uid);
  const slippageBps = Number(cfg.paper_slippage_bps || 5);
  const direction = pos.direction;
  const ch = computeNseIntradayCharges(Number(pos.entryPrice), exitPrice, Number(pos.qty), direction, slippageBps);
  const now = /* @__PURE__ */ new Date();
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
    closedAt: now
  });
  await db.delete(paperPositions).where(eq4(paperPositions.id, posId));
  const summaryMsg = `${exitReason} ${pos.symbol} x${pos.qty} @ \u20B9${exitPrice.toFixed(2)} | Gross \u20B9${ch.gross_pnl.toFixed(2)} \xB7 Fees/Slip -\u20B9${ch.total_charges.toFixed(2)} \xB7 Net ${ch.net_pnl >= 0 ? "+" : ""}\u20B9${ch.net_pnl.toFixed(2)}`;
  await logDecision(exitReason, pos.symbol, exitPrice, summaryMsg, pos.mode, uid);
  void sendTelegramAlert(summaryMsg, "PAPER_EXIT");
  const stats = await getTodayNetStats(uid);
  if (cfg.daily_goal_lock_enabled && stats.realized_net >= Number(cfg.daily_profit_goal || 100)) {
    await db.update(riskConfigs).set({ dailyGoalLocked: true, autoTraderActive: false, updatedAt: now }).where(eq4(riskConfigs.userId, uid));
    const lockMsg = `Daily Net Goal achieved (\u20B9${stats.realized_net.toFixed(2)} / \u20B9${Number(cfg.daily_profit_goal).toFixed(2)}). Daily Goal Lock enabled to protect gains.`;
    await logDecision("DAILY_GOAL_LOCK", pos.symbol, exitPrice, lockMsg, pos.mode, uid);
    void sendTelegramAlert(lockMsg, "GOAL_LOCK");
  } else if (stats.realized_net <= -Math.abs(Number(cfg.daily_max_loss || 250))) {
    await db.update(riskConfigs).set({
      killSwitchActive: true,
      killSwitchReason: `Daily max loss hit (\u20B9${stats.realized_net.toFixed(2)})`,
      autoTraderActive: false,
      updatedAt: now
    }).where(eq4(riskConfigs.userId, uid));
    const ksMsg = `Kill Switch engaged: Daily net loss reached \u20B9${stats.realized_net.toFixed(2)} (limit -\u20B9${Math.abs(Number(cfg.daily_max_loss)).toFixed(2)}).`;
    await logDecision("KILL_SWITCH", "", exitPrice, ksMsg, pos.mode, uid);
    void sendTelegramAlert(ksMsg, "KILL_SWITCH");
  } else if (stats.consecutive_losses >= Number(cfg.max_consecutive_losses || 2)) {
    await db.update(riskConfigs).set({ autoTraderActive: false, updatedAt: now }).where(eq4(riskConfigs.userId, uid));
    const cdMsg = `Auto-trader paused after ${stats.consecutive_losses} consecutive losses to prevent tilt trading.`;
    await logDecision("COOLDOWN_PAUSE", "", exitPrice, cdMsg, pos.mode, uid);
    void sendTelegramAlert(cdMsg, "COOLDOWN");
  }
  broadcast("positions_updated", { action: "close", symbol: pos.symbol, net_pnl: ch.net_pnl });
  return { ...ch, exit_reason: exitReason, symbol: pos.symbol };
}
async function squareOffAllPositions(reason = "MANUAL_SQUAREOFF_ALL", userId) {
  const uid = userId ?? await resolveOwnerUserId();
  const positions = await db.select({ id: paperPositions.id, symbol: paperPositions.symbol }).from(paperPositions).where(eq4(paperPositions.userId, uid));
  const results = [];
  for (const p of positions) {
    results.push(await closePaperPosition(p.id, getLatestPrice(p.symbol), reason, uid));
  }
  return results;
}
async function evaluatePositionsOnBar(barTime) {
  const positions = await db.select().from(paperPositions);
  if (!positions.length) return;
  for (const p of positions) {
    const cfg = await getRiskConfig(p.userId);
    const slippageBps = Number(cfg.paper_slippage_bps || 5);
    const symbol = p.symbol;
    const candles = getVisibleCandles(symbol);
    const bar = candles[candles.length - 1];
    if (!bar) continue;
    const dir = p.direction;
    const isBuy = dir === "BUY";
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
          "BREAKEVEN_SHIFT",
          symbol,
          bar.high,
          `Price reached \u20B9${bar.high.toFixed(2)}. Moved SL to breakeven+fees \u20B9${sl.toFixed(2)} to protect trade from loss.`,
          p.mode,
          p.userId
        );
      } else if (!isBuy && bar.low <= trigger && !beLocked) {
        sl = Math.min(sl, beInfo.target_price);
        beLocked = true;
        trailActive = true;
        await logDecision(
          "BREAKEVEN_SHIFT",
          symbol,
          bar.low,
          `Price reached \u20B9${bar.low.toFixed(2)}. Moved SL to breakeven+fees \u20B9${sl.toFixed(2)} to protect trade from loss.`,
          p.mode,
          p.userId
        );
      } else if (trailActive) {
        const trailGap = Math.max(Math.abs(tp - entry) * 0.42, entry * 2e-3);
        const candidate = isBuy ? Math.round((bar.high - trailGap) * 20) / 20 : Math.round((bar.low + trailGap) * 20) / 20;
        if (isBuy && candidate > sl + 0.1 || !isBuy && candidate < sl - 0.1) {
          sl = candidate;
          await logDecision(
            "TRAIL_SL",
            symbol,
            bar.close,
            `Trailing stop ratcheted to \u20B9${sl.toFixed(2)} as momentum extended.`,
            p.mode,
            p.userId
          );
        }
      }
    }
    await db.update(paperPositions).set({
      currentPrice: bar.close,
      stopLoss: sl,
      breakevenLocked: beLocked,
      trailingActive: trailActive,
      mfe: Math.round(mfe * 100) / 100,
      mae: Math.round(mae * 100) / 100
    }).where(eq4(paperPositions.id, p.id));
    const waitForProfit = Boolean(cfg.only_sell_on_profit);
    if (isBuy) {
      if (!waitForProfit && bar.low <= sl) {
        await closePaperPosition(p.id, sl, beLocked ? "TRAILING_SL" : "STOP_LOSS", p.userId);
        continue;
      }
      if (bar.high >= tp) {
        await closePaperPosition(p.id, tp, "TARGET_HIT", p.userId);
        continue;
      }
    } else {
      if (!waitForProfit && bar.high >= sl) {
        await closePaperPosition(p.id, sl, beLocked ? "TRAILING_SL" : "STOP_LOSS", p.userId);
        continue;
      }
      if (bar.low <= tp) {
        await closePaperPosition(p.id, tp, "TARGET_HIT", p.userId);
        continue;
      }
    }
    if (cfg.enforce_mis_cutoff && (barTime || bar.time) >= "15:10") {
      await closePaperPosition(p.id, bar.close, "MIS_SQUAREOFF_1515", p.userId);
    }
  }
}
async function runAutoTraderStep(userId) {
  const uid = userId ?? await resolveOwnerUserId();
  const cfg = await getRiskConfig(uid);
  if (!cfg.auto_trader_active || cfg.kill_switch_active) return;
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) return;
  const openRows = await db.select({ symbol: paperPositions.symbol }).from(paperPositions).where(eq4(paperPositions.userId, uid));
  if (openRows.length >= Number(cfg.max_open_positions || 3)) return;
  const visible = getVisibleCandlesMap();
  const heldSymbols = new Set(openRows.map((r) => r.symbol));
  const modeLabel = dataSourceLabel === "upstox_live" ? "live" : "replay";
  try {
    if (cfg.auto_strategy_source === "custom_script" && cfg.auto_custom_strategy_id) {
      const [custom] = await db.select().from(customStrategies).where(and(eq4(customStrategies.id, cfg.auto_custom_strategy_id), eq4(customStrategies.userId, uid)));
      if (!custom) {
        await logDecision(
          "AUTO_ERROR",
          "",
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
        candles: visible[i.symbol] || []
      }));
      const customEval = await runPythonJson("custom_runner.py", {
        mode: "evaluate_latest",
        code: custom.code,
        instruments: targetInstruments,
        params: {
          capital: Number(cfg.capital_per_stock || 1e4),
          leverage: Number(cfg.leverage || 5),
          slippage_bps: Number(cfg.paper_slippage_bps || 5)
        }
      });
      if (!customEval.valid) {
        await logDecision(
          "AUTO_ERROR",
          "",
          null,
          `Custom script "${custom.name}" failed: ${(customEval.errors || ["Validation error"]).join("; ")}`,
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
          rationale: `[Custom Python \xB7 ${custom.name}] ${sig.reason}`,
          mode: modeLabel
        });
        heldSymbols.add(sym);
        if (heldSymbols.size >= Number(cfg.max_open_positions || 3)) break;
      }
      return;
    }
    let effectiveWeights = { ...cfg.strategy_weights };
    const selectedPredefined = Array.isArray(cfg.auto_builtin_strategies) ? cfg.auto_builtin_strategies : [];
    const usingSubset = cfg.auto_strategy_source === "predefined_selected" && selectedPredefined.length > 0;
    if (usingSubset) {
      const enabledSet = new Set(selectedPredefined);
      effectiveWeights = Object.fromEntries(
        Object.entries(cfg.strategy_weights).map(([k, w]) => [k, enabledSet.has(k) ? Math.max(0.5, Number(w || 1)) : 0])
      );
    }
    const payload = {
      daily_profit_target: Math.max(1, Number(cfg.daily_profit_goal || 100)),
      risk_tier: String(cfg.risk_tier || "balanced"),
      leverage: Number(cfg.leverage || 5),
      capital_limit: Number(cfg.capital_per_stock || 1e4),
      slippage_bps: Number(cfg.paper_slippage_bps || 5),
      max_open_positions: Number(cfg.max_open_positions || 3),
      preferred_symbols: cfg.tracked_symbols && cfg.tracked_symbols.length ? cfg.tracked_symbols : [],
      strategy_weights: effectiveWeights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || []
      }))
    };
    const planRes = await runPythonJson("goal_planner.py", payload);
    if (cfg.regime_filter_enabled && planRes.overall_regime === "CHOPPY") {
      await logDecision(
        "SKIP",
        "",
        null,
        "Regime filter paused auto-entry: Nifty/universe is CHOPPY (low ADX). Waiting for clean trend.",
        modeLabel,
        uid
      );
      return;
    }
    const chosenPlan = planRes.plans.find((p) => p.recommended) || planRes.plans[1] || planRes.plans[0];
    if (!chosenPlan) return;
    const strategyTag = usingSubset ? `Predefined: ${selectedPredefined.map((s) => s.toUpperCase()).join("+")}` : `Auto ${chosenPlan.tier} Combo`;
    for (const leg of chosenPlan.legs) {
      const sym = String(leg.symbol);
      if (heldSymbols.has(sym)) continue;
      if (Number(leg.confidence || 0) < 42) {
        await logDecision(
          "SKIP",
          sym,
          Number(leg.entry_price),
          `Skipped ${sym}: confluence confidence ${leg.confidence}% below 42% auto-trade floor.`,
          modeLabel,
          uid
        );
        continue;
      }
      const reasons = Array.isArray(leg.strategy_reasons) ? leg.strategy_reasons.join(" ") : "";
      await openPaperPosition({
        userId: uid,
        symbol: sym,
        direction: String(leg.direction),
        qty: Number(leg.qty),
        leverage: Number(leg.leverage || cfg.leverage || 5),
        stop_loss: Number(leg.stop_loss),
        target_price: Number(leg.target_price),
        trailing_trigger: Number(leg.trailing_trigger),
        strategy_tag: strategyTag,
        rationale: `${leg.agreeing_strategies}/${leg.total_strategies} strategies agreed (${leg.confidence}% conf). ${reasons}`.trim(),
        mode: modeLabel
      });
      heldSymbols.add(sym);
      if (heldSymbols.size >= Number(cfg.max_open_positions || 3)) break;
    }
  } catch (err) {
    await logDecision(
      "AUTO_ERROR",
      "",
      null,
      `Auto-trader step error: ${err.message}`,
      modeLabel,
      uid
    );
  }
}
async function evaluatePriceAlerts() {
  const alerts = await db.select().from(priceAlerts).where(and(eq4(priceAlerts.active, true), eq4(priceAlerts.triggered, false)));
  if (!alerts.length) return;
  const now = /* @__PURE__ */ new Date();
  for (const a of alerts) {
    const sym = a.symbol;
    const candles = getVisibleCandles(sym);
    if (!candles.length) continue;
    const bar = candles[candles.length - 1];
    const open = candles[0].open;
    const chgPct = open > 0 ? (bar.close - open) / open * 100 : 0;
    const cond = a.conditionType;
    const thr = Number(a.threshold);
    let pv = 0;
    let vol = 0;
    for (const c of candles) {
      const v = Math.max(c.volume, 1);
      pv += (c.high + c.low + c.close) / 3 * v;
      vol += v;
    }
    const vw = pv / Math.max(vol, 1);
    const prevClose = candles.length >= 2 ? candles[candles.length - 2].close : bar.open;
    let hit = false;
    let reason = "";
    if (cond === "PRICE_ABOVE" && bar.high >= thr) {
      hit = true;
      reason = `${sym} crossed above \u20B9${thr.toFixed(2)} (hit \u20B9${bar.high.toFixed(2)})`;
    } else if (cond === "PRICE_BELOW" && bar.low <= thr) {
      hit = true;
      reason = `${sym} dropped below \u20B9${thr.toFixed(2)} (hit \u20B9${bar.low.toFixed(2)})`;
    } else if (cond === "VWAP_CROSS_UP" && prevClose <= vw && bar.close > vw) {
      hit = true;
      reason = `${sym} crossed above VWAP (\u20B9${vw.toFixed(2)}) at \u20B9${bar.close.toFixed(2)}`;
    } else if (cond === "VWAP_CROSS_DN" && prevClose >= vw && bar.close < vw) {
      hit = true;
      reason = `${sym} crossed below VWAP (\u20B9${vw.toFixed(2)}) at \u20B9${bar.close.toFixed(2)}`;
    } else if (cond === "DAY_CHANGE_PCT_UP" && chgPct >= thr) {
      hit = true;
      reason = `${sym} gained +${chgPct.toFixed(2)}% (alert threshold +${thr.toFixed(2)}%)`;
    }
    if (hit) {
      await db.update(priceAlerts).set({ triggered: true, triggeredAt: now, triggeredPrice: bar.close }).where(eq4(priceAlerts.id, a.id));
      const note = String(a.note || "").trim();
      const msg = `ALERT: ${reason}${note ? ` \u2014 ${note}` : ""}`;
      await logDecision("PRICE_ALERT", sym, bar.close, msg, dataSourceLabel === "upstox_live" ? "live" : "replay", a.userId);
      void sendTelegramAlert(msg, "PRICE_ALERT");
      broadcast("alerts_updated", { id: a.id, symbol: sym, price: bar.close });
    }
  }
}
async function stepReplayForward(bars = 1, userId) {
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
  broadcast("replay_tick", state);
  return state;
}
function startReplay(speed, userId) {
  if (typeof speed === "number" && speed >= 1 && speed <= 20) {
    replaySpeed = speed;
  }
  stopReplay();
  replayPlaying = true;
  const intervalMs = Math.max(250, Math.round(2e3 / replaySpeed));
  replayTimer = setInterval(() => {
    void stepReplayForward(1, userId).then((st2) => {
      if (st2.cursor >= st2.total_bars) {
        stopReplay();
      }
    });
  }, intervalMs);
  const st = getReplayState();
  broadcast("replay_tick", st);
  return st;
}
function stopReplay() {
  if (replayTimer) {
    clearInterval(replayTimer);
    replayTimer = null;
  }
  replayPlaying = false;
  const st = getReplayState();
  broadcast("replay_tick", st);
  return st;
}
function setReplaySpeed(speed) {
  replaySpeed = Math.max(1, Math.min(20, Math.round(speed)));
  if (replayPlaying) {
    return startReplay(replaySpeed);
  }
  return getReplayState();
}
async function handleTelegramCommand(cmd, args) {
  const ownerId = await resolveOwnerUserId();
  const cfg = await getRiskConfig(ownerId);
  const stats = await getTodayNetStats(ownerId);
  switch (cmd) {
    case "/status":
      return [
        `ArthaPaper Status (PAPER_TRADING_ONLY=true)`,
        `Mode: ${dataSourceLabel === "upstox_live" ? "Upstox Live" : `Replay (${replayScenario})`}`,
        `Auto-Trader: ${cfg.auto_trader_active ? "ARMED" : "PAUSED"}`,
        `Daily Goal Lock: ${cfg.daily_goal_locked ? "LOCKED" : "OPEN"}`,
        `Kill Switch: ${cfg.kill_switch_active ? "ACTIVE" : "OFF"}`,
        `Open Positions: ${stats.open_positions_count}/${cfg.max_open_positions}`
      ].join("\n");
    case "/pnl":
      return [
        `Daily P&L Summary`,
        `Goal: \u20B9${Number(cfg.daily_profit_goal).toFixed(2)}`,
        `Realized Net: \u20B9${stats.realized_net.toFixed(2)}`,
        `Unrealized Net: \u20B9${stats.unrealized_net.toFixed(2)}`,
        `Total MTM: \u20B9${stats.total_mtm.toFixed(2)}`,
        `Charges & Slip: \u20B9${stats.total_charges.toFixed(2)}`,
        `Win Rate: ${stats.win_rate}% (${stats.win_count}/${stats.closed_trades_count})`
      ].join("\n");
    case "/positions": {
      const open = await db.select().from(paperPositions).where(eq4(paperPositions.userId, ownerId));
      if (!open.length) return "No open paper positions right now.";
      return open.map(
        (p) => `${p.direction} ${p.symbol} x${p.qty} @ \u20B9${Number(p.entryPrice).toFixed(2)} -> \u20B9${Number(p.currentPrice).toFixed(2)} (SL \u20B9${Number(p.stopLoss).toFixed(2)} / TP \u20B9${Number(p.targetPrice).toFixed(2)})`
      ).join("\n");
    }
    case "/suggest": {
      const visible = getVisibleCandlesMap();
      const res = await runPythonJson(
        "intraday_scanner.py",
        {
          strategy_weights: cfg.strategy_weights,
          instruments: NSE_UNIVERSE.map((i) => ({
            symbol: i.symbol,
            name: i.name,
            sector: i.sector,
            candles: visible[i.symbol] || []
          }))
        }
      );
      const top3 = res.stocks.slice(0, 3).map((s) => `${s.action} ${s.symbol} @ \u20B9${s.ltp} (${s.confidence}% conf, SL \u20B9${s.suggested_sl}, TP \u20B9${s.suggested_target})`);
      return `Regime: ${res.overall_regime}
` + top3.join("\n");
    }
    case "/goal": {
      const amt = Number(args);
      if (!Number.isFinite(amt) || amt < 20) return "Usage: /goal <amount> (minimum \u20B920)";
      await db.update(riskConfigs).set({ dailyProfitGoal: amt, netTargetPerTrade: amt, dailyGoalLocked: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq4(riskConfigs.userId, ownerId));
      await logDecision(
        "GOAL_UPDATED",
        "",
        null,
        `Daily net profit goal updated to \u20B9${amt} via Telegram.`,
        dataSourceLabel === "upstox_live" ? "live" : "replay",
        ownerId
      );
      return `Updated Daily Net Profit Goal to \u20B9${amt.toFixed(2)}. Daily Goal Lock reset.`;
    }
    case "/pause":
      await db.update(riskConfigs).set({ autoTraderActive: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq4(riskConfigs.userId, ownerId));
      return "Auto-Trader paused. Existing positions remain protected by SL/TP.";
    case "/auto":
    case "/resume":
      if (cfg.kill_switch_active) return "Cannot resume: Kill Switch is active.";
      await db.update(riskConfigs).set({ autoTraderActive: true, updatedAt: /* @__PURE__ */ new Date() }).where(eq4(riskConfigs.userId, ownerId));
      return "Auto-Trader ARMED in PAPER_TRADING_ONLY mode.";
    case "/squareoff": {
      const closed = await squareOffAllPositions("TELEGRAM_SQUAREOFF", ownerId);
      const after = await getTodayNetStats(ownerId);
      return `Squared off ${closed.length} paper position(s). Realized Net today: \u20B9${after.realized_net.toFixed(2)}`;
    }
    default:
      return "Commands: /status /pnl /positions /suggest /goal <amt> /pause /auto /squareoff";
  }
}

// server/routes/api.routes.ts
import { Router } from "express";

// server/auth.ts
import { asc as asc3, count as count3, eq as eq5, lte, or } from "drizzle-orm";

// server/cryptoBox.ts
import crypto2 from "crypto";
var EPHEMERAL_JWT_KEY = crypto2.randomBytes(32);
var EPHEMERAL_ENC_KEY = crypto2.randomBytes(32);
function getJwtKey() {
  const raw = (process.env.JWT_SECRET || "").trim();
  if (!raw) return EPHEMERAL_JWT_KEY;
  return crypto2.createHash("sha256").update(raw).digest();
}
function getEncryptionKey() {
  const raw = (process.env.CREDENTIALS_ENCRYPTION_KEY || "").trim();
  if (!raw) return EPHEMERAL_ENC_KEY;
  return crypto2.createHash("sha256").update(raw).digest();
}
function isEncryptionKeyPersistent() {
  return Boolean((process.env.CREDENTIALS_ENCRYPTION_KEY || "").trim());
}
function encryptSecret(plaintext) {
  const clean = plaintext.trim();
  if (!clean) return "";
  const iv = crypto2.randomBytes(12);
  const cipher = crypto2.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
function decryptSecret(packed) {
  if (!packed) return "";
  const parts = packed.split(".");
  if (parts.length !== 3) return "";
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const decipher = crypto2.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, "base64url")), decipher.final()]);
    return dec.toString("utf8");
  } catch {
    return "";
  }
}
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const hash = crypto2.scryptSync(password, salt, 64).toString("hex");
  return { hash, salt };
}
function verifyPassword(password, hashHex, saltHex) {
  if (!password || !hashHex || !saltHex) return false;
  try {
    const computed = crypto2.scryptSync(password, saltHex, 64);
    const stored = Buffer.from(hashHex, "hex");
    if (computed.length !== stored.length) return false;
    return crypto2.timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
}
function signJwt(claims, ttlSeconds = 60 * 60 * 24 * 7) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const now = Math.floor(Date.now() / 1e3);
  const fullClaims = {
    sub: claims.sub,
    username: claims.username,
    role: claims.role,
    jti: crypto2.randomBytes(16).toString("hex"),
    iat: now,
    exp: now + ttlSeconds
  };
  const payload = Buffer.from(JSON.stringify(fullClaims)).toString("base64url");
  const data = `${header}.${payload}`;
  const sig = crypto2.createHmac("sha256", getJwtKey()).update(data).digest("base64url");
  return `${data}.${sig}`;
}
function verifyJwt(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  try {
    const data = `${header}.${payload}`;
    const expected = crypto2.createHmac("sha256", getJwtKey()).update(data).digest();
    const provided = Buffer.from(sig, "base64url");
    if (expected.length !== provided.length || !crypto2.timingSafeEqual(expected, provided)) {
      return null;
    }
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1e3);
    if (typeof claims.sub !== "number" || typeof claims.username !== "string" || claims.role !== "owner" && claims.role !== "user" || typeof claims.jti !== "string" || typeof claims.exp !== "number" || claims.exp <= now) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}
function maskSecret(value, head = 4, tail = 4) {
  if (!value) return "";
  if (value.length <= head + tail + 2) return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
  return `${value.slice(0, head)}\u2022\u2022\u2022\u2022${value.slice(-tail)}`;
}

// server/auth.ts
var authAttempts = /* @__PURE__ */ new Map();
var AUTH_WINDOW_MS = 6e4;
var AUTH_MAX_ATTEMPTS = 15;
function checkAuthRateLimit(ip) {
  const key = ip || "unknown";
  const now = Date.now();
  const prev = (authAttempts.get(key) || []).filter((t) => now - t < AUTH_WINDOW_MS);
  if (prev.length >= AUTH_MAX_ATTEMPTS) {
    authAttempts.set(key, prev);
    return false;
  }
  prev.push(now);
  authAttempts.set(key, prev);
  if (authAttempts.size > 500) {
    for (const [k, times] of authAttempts.entries()) {
      if (times.every((t) => now - t >= AUTH_WINDOW_MS)) authAttempts.delete(k);
    }
  }
  return true;
}
function deriveUsername(row) {
  if (row.username && row.username.trim()) return row.username.trim().toLowerCase();
  if (row.email && row.email.includes("@")) return row.email.split("@")[0].toLowerCase();
  return row.uid.slice(0, 16).toLowerCase();
}
async function ensureUserIntegrationRow(userId) {
  await db.insert(userIntegrations).values({ userId, updatedAt: /* @__PURE__ */ new Date() }).onConflictDoNothing({ target: userIntegrations.userId });
}
async function getAuthStatus() {
  const [row] = await db.select({ cnt: count3() }).from(users);
  const userCount = Number(row?.cnt ?? 0);
  return {
    has_users: userCount > 0,
    user_count: userCount,
    single_user_mode: false,
    owner_env_managed: false,
    paper_trading_only: true,
    encryption_persistent: isEncryptionKeyPersistent(),
    owner_env_available: false
  };
}
async function getUserIntegrationsMasked(userId, _role, replayUnlocked) {
  await ensureUserIntegrationRow(userId);
  const [row] = await db.select().from(userIntegrations).where(eq5(userIntegrations.userId, userId));
  const dbUpstoxTok = decryptSecret(row?.upstoxAccessTokenEnc || "");
  const dbTgBot = decryptSecret(row?.telegramBotTokenEnc || "");
  const dbTgChat = decryptSecret(row?.telegramChatIdEnc || "");
  const hasAnyDbUpstox = Boolean(
    row?.upstoxAccessTokenEnc || row?.upstoxApiKeyEnc || row?.upstoxApiSecretEnc || row?.upstoxRedirectUri || row?.upstoxTokenMasked || row?.upstoxUserId
  );
  const hasDbUpstox = Boolean(row?.upstoxAccessTokenEnc || row?.upstoxApiKeyEnc);
  const meta = dbUpstoxTok ? decodeJwtMeta(dbUpstoxTok) : { userId: "", expIso: "", expired: true, remainingMinutes: 0 };
  const hasUpstoxToken = Boolean(row?.upstoxAccessTokenEnc);
  const hasUpstoxApiKey = Boolean(row?.upstoxApiKeyEnc);
  const hasUpstoxApiSecret = Boolean(row?.upstoxApiSecretEnc);
  const hasUpstox = hasDbUpstox;
  const upstoxSource = hasAnyDbUpstox ? "db" : "none";
  const hasAnyDbTg = Boolean(
    row?.telegramBotTokenEnc || row?.telegramChatIdEnc || row?.telegramBotTokenMasked || row?.telegramChatIdMasked
  );
  const hasDbTg = Boolean(row?.telegramBotTokenEnc && row?.telegramChatIdEnc);
  const hasTelegram = hasDbTg;
  const telegramSource = hasAnyDbTg ? "db" : "none";
  const hasDbMssql = Boolean(row?.mssqlConnEnc);
  const hasMssql = hasDbMssql;
  const mssqlSource = hasDbMssql ? "db" : "none";
  return {
    has_upstox: hasUpstox,
    has_upstox_token: hasUpstoxToken,
    has_upstox_api_key: hasUpstoxApiKey,
    has_upstox_api_secret: hasUpstoxApiSecret,
    upstox_token_masked: dbUpstoxTok ? maskSecret(dbUpstoxTok, 6, 4) : row?.upstoxTokenMasked || "",
    upstox_token_exp: meta.expIso || row?.upstoxTokenExp || "",
    upstox_token_expired: !dbUpstoxTok || meta.expired,
    upstox_user_id: meta.userId || row?.upstoxUserId || "",
    upstox_redirect_uri: row?.upstoxRedirectUri || "",
    upstox_source: upstoxSource,
    has_telegram: hasTelegram,
    telegram_bot_token_masked: dbTgBot ? maskSecret(dbTgBot, 6, 4) : row?.telegramBotTokenMasked || "",
    telegram_chat_id_masked: dbTgChat ? `\u2022\u2022\u2022\u2022${dbTgChat.slice(-4)}` : row?.telegramChatIdMasked || "",
    telegram_source: telegramSource,
    has_mssql: hasMssql,
    mssql_source: mssqlSource,
    uses_owner_env: false,
    encryption_persistent: isEncryptionKeyPersistent(),
    integration_ready: hasUpstox || replayUnlocked,
    updated_at: row?.updatedAt instanceof Date ? row.updatedAt.toISOString() : ""
  };
}
async function toPublicUser(row) {
  const role = row.role === "owner" ? "owner" : "user";
  const replayUnlocked = Boolean(row.replayUnlocked);
  const integ = await getUserIntegrationsMasked(row.id, role, replayUnlocked);
  const uname = deriveUsername(row);
  return {
    id: Number(row.id),
    username: uname,
    display_name: row.displayName || uname,
    email: row.email || "",
    role,
    replay_unlocked: replayUnlocked,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    integration_ready: integ.integration_ready,
    has_upstox: integ.has_upstox,
    has_telegram: integ.has_telegram,
    has_mssql: integ.has_mssql,
    uses_owner_env: integ.uses_owner_env
  };
}
async function syncUserRuntimeFromDb(userId) {
  const [row] = await db.select().from(userIntegrations).where(eq5(userIntegrations.userId, userId));
  const upstoxTok = row ? decryptSecret(row.upstoxAccessTokenEnc || "") : "";
  const upstoxKey = row ? decryptSecret(row.upstoxApiKeyEnc || "") : "";
  const upstoxSecret = row ? decryptSecret(row.upstoxApiSecretEnc || "") : "";
  const redirectUri = row ? row.upstoxRedirectUri || "" : "";
  await updateUpstoxRuntimeConfig({
    access_token: upstoxTok,
    api_key: upstoxKey,
    api_secret: upstoxSecret,
    redirect_uri: redirectUri,
    replace: true
  });
  const tgBot = row ? decryptSecret(row.telegramBotTokenEnc || "") : "";
  const tgChat = row ? decryptSecret(row.telegramChatIdEnc || "") : "";
  await updateTelegramConfig(tgBot, tgChat, true);
}
async function registerUser(input) {
  const rawIdentifier = String(input.username || "").trim().toLowerCase();
  const password = String(input.password || "");
  const inputEmail = String(input.email || "").trim().toLowerCase().slice(0, 120);
  let username = rawIdentifier;
  let email = inputEmail;
  if (rawIdentifier.includes("@")) {
    if (!email) email = rawIdentifier.slice(0, 120);
    const localPart = rawIdentifier.split("@")[0] || "user";
    username = localPart.replace(/[^a-z0-9._-]/g, "").slice(0, 32);
    if (username.length < 3) username = `${username}_user`.slice(0, 32);
  }
  const displayName = String(input.display_name || "").trim().slice(0, 60) || username;
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error("Username must be 3\u201332 characters using letters, numbers, dot, underscore, or hyphen.");
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error("Password must be between 8 and 128 characters.");
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address or leave it blank.");
  }
  const [dupUser] = await db.select({ id: users.id }).from(users).where(eq5(users.username, username)).limit(1);
  if (dupUser) {
    const err = new Error("That username is already registered. Please sign in or pick another.");
    err.status = 409;
    throw err;
  }
  if (email) {
    const [dupEmail] = await db.select({ id: users.id }).from(users).where(eq5(users.email, email)).limit(1);
    if (dupEmail) {
      const err = new Error("That email is already registered. Please sign in.");
      err.status = 409;
      throw err;
    }
  }
  const now = /* @__PURE__ */ new Date();
  const { hash, salt } = hashPassword(password);
  const [inserted] = await db.insert(users).values({
    uid: `user:${username}:${now.getTime()}`,
    username,
    displayName,
    email,
    passwordHash: hash,
    passwordSalt: salt,
    role: "user",
    replayUnlocked: false,
    createdAt: now,
    updatedAt: now
  }).returning();
  await ensureUserIntegrationRow(inserted.id);
  await ensureUserWorkspaceDefaults(inserted.id);
  await syncUserRuntimeFromDb(inserted.id);
  const user = await toPublicUser(inserted);
  const token = signJwt({ sub: user.id, username: user.username, role: "user" });
  return {
    token,
    user,
    integrations: await getUserIntegrationsMasked(user.id, "user", user.replay_unlocked)
  };
}
async function loginUser(input) {
  const identifier = String(input.username || "").trim().toLowerCase();
  const password = String(input.password || "");
  if (!identifier || !password) {
    throw new Error("Username and password are required.");
  }
  const [row] = await db.select().from(users).where(or(eq5(users.username, identifier), eq5(users.email, identifier))).limit(1);
  if (!row) {
    throw new Error("Account not found. Please create an account first.");
  }
  if (!row.passwordHash || !row.passwordSalt || !verifyPassword(password, row.passwordHash, row.passwordSalt)) {
    throw new Error("Incorrect password. Please try again.");
  }
  await syncUserRuntimeFromDb(row.id);
  const user = await toPublicUser(row);
  const role = row.role === "owner" ? "owner" : "user";
  const token = signJwt({ sub: user.id, username: user.username, role });
  return {
    token,
    user,
    integrations: await getUserIntegrationsMasked(user.id, role, user.replay_unlocked)
  };
}
async function revokeJwt(jti, exp) {
  const nowSec = Math.floor(Date.now() / 1e3);
  await db.delete(revokedJtis).where(lte(revokedJtis.expiresAt, nowSec));
  await db.insert(revokedJtis).values({ jti, expiresAt: exp }).onConflictDoNothing({ target: revokedJtis.jti });
  await updateUpstoxRuntimeConfig({ replace: true });
  await updateTelegramConfig("", "", true);
}
function readCookieValue(cookieHeader, name) {
  if (!cookieHeader) return "";
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return "";
}
function requireJwt(req, res, next) {
  const header = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const rawToken = match ? match[1].trim() : readCookieValue(req.headers.cookie, "arthapaper_jwt");
  if (!rawToken) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const claims = verifyJwt(rawToken);
  if (!claims) {
    res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    return;
  }
  void (async () => {
    try {
      const [revoked] = await db.select({ jti: revokedJtis.jti }).from(revokedJtis).where(eq5(revokedJtis.jti, claims.jti)).limit(1);
      if (revoked) {
        res.status(401).json({ error: "Session has been signed out. Please sign in again." });
        return;
      }
      const [row] = await db.select().from(users).where(eq5(users.id, claims.sub)).limit(1);
      if (!row) {
        res.status(401).json({ error: "Account no longer exists." });
        return;
      }
      req.authUser = {
        ...await toPublicUser(row),
        jti: claims.jti,
        exp: claims.exp
      };
      next();
    } catch (err) {
      console.error("Auth verification error:", err);
      res.status(500).json({ error: "Database verification failed. Please try again." });
    }
  })();
}
function requireOwner(req, res, next) {
  if (!req.authUser || req.authUser.role !== "owner") {
    res.status(403).json({ error: "Owner permission required." });
    return;
  }
  next();
}
async function unlockReplayForUser(userId) {
  const [row] = await db.update(users).set({ replayUnlocked: true, updatedAt: /* @__PURE__ */ new Date() }).where(eq5(users.id, userId)).returning();
  return toPublicUser(row);
}
async function saveUserIntegrations(userId, role, replayUnlocked, input) {
  await ensureUserIntegrationRow(userId);
  const [cur] = await db.select().from(userIntegrations).where(eq5(userIntegrations.userId, userId));
  const upstoxTok = typeof input.upstox_access_token === "string" && input.upstox_access_token.trim() ? input.upstox_access_token.trim() : "";
  const upstoxKey = typeof input.upstox_api_key === "string" && input.upstox_api_key.trim() ? input.upstox_api_key.trim() : "";
  const upstoxSecret = typeof input.upstox_api_secret === "string" && input.upstox_api_secret.trim() ? input.upstox_api_secret.trim() : "";
  const redirectUri = typeof input.upstox_redirect_uri === "string" ? input.upstox_redirect_uri.trim().slice(0, 300) : cur.upstoxRedirectUri;
  const tgBot = typeof input.telegram_bot_token === "string" && input.telegram_bot_token.trim() ? input.telegram_bot_token.trim() : "";
  const tgChat = typeof input.telegram_chat_id === "string" && input.telegram_chat_id.trim() ? input.telegram_chat_id.trim() : "";
  const mssqlConn = typeof input.mssql_connection_string === "string" && input.mssql_connection_string.trim() ? input.mssql_connection_string.trim() : "";
  const tokMeta = upstoxTok ? decodeJwtMeta(upstoxTok) : null;
  await db.update(userIntegrations).set({
    upstoxAccessTokenEnc: upstoxTok ? encryptSecret(upstoxTok) : cur.upstoxAccessTokenEnc,
    upstoxApiKeyEnc: upstoxKey ? encryptSecret(upstoxKey) : cur.upstoxApiKeyEnc,
    upstoxApiSecretEnc: upstoxSecret ? encryptSecret(upstoxSecret) : cur.upstoxApiSecretEnc,
    upstoxRedirectUri: redirectUri,
    upstoxTokenMasked: upstoxTok ? maskSecret(upstoxTok, 6, 4) : cur.upstoxTokenMasked,
    upstoxTokenExp: tokMeta ? tokMeta.expIso : cur.upstoxTokenExp,
    upstoxUserId: tokMeta ? tokMeta.userId : cur.upstoxUserId,
    upstoxLastStatus: upstoxTok || upstoxKey ? "saved_encrypted" : cur.upstoxLastStatus,
    telegramBotTokenEnc: tgBot ? encryptSecret(tgBot) : cur.telegramBotTokenEnc,
    telegramChatIdEnc: tgChat ? encryptSecret(tgChat) : cur.telegramChatIdEnc,
    telegramBotTokenMasked: tgBot ? maskSecret(tgBot, 6, 4) : cur.telegramBotTokenMasked,
    telegramChatIdMasked: tgChat ? `\u2022\u2022\u2022\u2022${tgChat.slice(-4)}` : cur.telegramChatIdMasked,
    mssqlConnEnc: mssqlConn ? encryptSecret(mssqlConn) : cur.mssqlConnEnc,
    updatedAt: /* @__PURE__ */ new Date()
  }).where(eq5(userIntegrations.userId, userId));
  await syncUserRuntimeFromDb(userId);
  return getUserIntegrationsMasked(userId, role, replayUnlocked);
}
async function clearUserIntegration(userId, role, replayUnlocked, kind) {
  await ensureUserIntegrationRow(userId);
  const now = /* @__PURE__ */ new Date();
  if (kind === "all") {
    await db.update(userIntegrations).set({
      upstoxAccessTokenEnc: "",
      upstoxApiKeyEnc: "",
      upstoxApiSecretEnc: "",
      upstoxRedirectUri: "",
      upstoxTokenMasked: "",
      upstoxTokenExp: "",
      upstoxUserId: "",
      upstoxLastStatus: "not_configured",
      telegramBotTokenEnc: "",
      telegramChatIdEnc: "",
      telegramBotTokenMasked: "",
      telegramChatIdMasked: "",
      mssqlConnEnc: "",
      updatedAt: now
    }).where(eq5(userIntegrations.userId, userId));
  } else if (kind === "upstox") {
    await db.update(userIntegrations).set({
      upstoxAccessTokenEnc: "",
      upstoxApiKeyEnc: "",
      upstoxApiSecretEnc: "",
      upstoxRedirectUri: "",
      upstoxTokenMasked: "",
      upstoxTokenExp: "",
      upstoxUserId: "",
      upstoxLastStatus: "not_configured",
      updatedAt: now
    }).where(eq5(userIntegrations.userId, userId));
  } else if (kind === "telegram") {
    await db.update(userIntegrations).set({
      telegramBotTokenEnc: "",
      telegramChatIdEnc: "",
      telegramBotTokenMasked: "",
      telegramChatIdMasked: "",
      updatedAt: now
    }).where(eq5(userIntegrations.userId, userId));
  } else if (kind === "mssql") {
    await db.update(userIntegrations).set({ mssqlConnEnc: "", updatedAt: now }).where(eq5(userIntegrations.userId, userId));
  }
  await syncUserRuntimeFromDb(userId);
  return getUserIntegrationsMasked(userId, role, replayUnlocked);
}
async function listUsersForOwner() {
  const rows = await db.select().from(users).orderBy(asc3(users.id));
  return Promise.all(rows.map((r) => toPublicUser(r)));
}

// server/controllers/http.ts
var asyncRoute = (fn) => (req, res) => {
  fn(req, res).catch((err) => {
    const msg = err instanceof Error ? err.message : "Unexpected server error";
    const cause = err && typeof err === "object" && "cause" in err && err.cause && typeof err.cause === "object" ? err.cause : null;
    const code = typeof cause?.code === "string" ? cause.code : void 0;
    const causeMsg = typeof cause?.message === "string" ? cause.message.replace(/(mssql|postgres(ql)?):\/\/\S+/gi, "[REDACTED_URL]").replace(/(password|pwd)=[^;\s]+/gi, "$1=[REDACTED]") : void 0;
    res.status(400).json({ error: msg, ...code ? { code } : {}, ...causeMsg ? { detail: causeMsg } : {} });
  });
};

// server/bll/auth.bll.ts
var AuthBll = class {
  checkRateLimit(ip) {
    return checkAuthRateLimit(ip);
  }
  async getStatus() {
    return getAuthStatus();
  }
  async register(input) {
    return registerUser(input);
  }
  async login(input) {
    return loginUser(input);
  }
  async getCurrentProfile(u) {
    return {
      user: {
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        email: u.email,
        role: u.role,
        replay_unlocked: u.replay_unlocked,
        created_at: u.created_at,
        integration_ready: u.integration_ready,
        has_upstox: u.has_upstox,
        has_telegram: u.has_telegram,
        has_mssql: u.has_mssql,
        uses_owner_env: u.uses_owner_env
      },
      integrations: await getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked)
    };
  }
  async logout(jti, exp) {
    await revokeJwt(jti, exp);
    return { ok: true };
  }
  async unlockReplay(userId) {
    const updated = await unlockReplayForUser(userId);
    return {
      user: updated,
      integrations: await getUserIntegrationsMasked(updated.id, updated.role, updated.replay_unlocked)
    };
  }
  async listUsersForOwner() {
    return { users: await listUsersForOwner() };
  }
  async getUserIntegrations(userId, role, replayUnlocked) {
    return getUserIntegrationsMasked(userId, role, replayUnlocked);
  }
  async updateUserIntegrations(userId, role, replayUnlocked, payload) {
    return saveUserIntegrations(userId, role, replayUnlocked, payload);
  }
  async removeUserIntegration(userId, role, replayUnlocked, kind) {
    return clearUserIntegration(userId, role, replayUnlocked, kind);
  }
  async removeAllUserIntegrations(userId, role, replayUnlocked) {
    return clearUserIntegration(userId, role, replayUnlocked, "all");
  }
};
var authBll = new AuthBll();

// shared/enums.ts
var BUILTIN_STRATEGY_KEYS = [
  "vwap" /* VWAP */,
  "orb" /* ORB */,
  "ema" /* EMA */,
  "rsi" /* RSI */,
  "rvol" /* RVOL */,
  "mean_reversion" /* MEAN_REVERSION */
];
var VALID_ALERT_CONDITIONS = [
  "PRICE_ABOVE" /* PRICE_ABOVE */,
  "PRICE_BELOW" /* PRICE_BELOW */,
  "VWAP_CROSS_UP" /* VWAP_CROSS_UP */,
  "VWAP_CROSS_DN" /* VWAP_CROSS_DN */,
  "DAY_CHANGE_PCT_UP" /* DAY_CHANGE_PCT_UP */
];

// server/controllers/auth.controller.ts
function cookieOptions(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const isSecure = req.secure || proto === "https";
  return {
    httpOnly: true,
    path: "/",
    sameSite: isSecure ? "none" : "lax",
    secure: isSecure
  };
}
function setSessionCookie(req, res, token) {
  res.cookie("arthapaper_jwt", token, {
    ...cookieOptions(req),
    maxAge: 7 * 24 * 60 * 60 * 1e3
  });
}
function clearSessionCookie(req, res) {
  res.clearCookie("arthapaper_jwt", cookieOptions(req));
}
var AuthController = class {
  async status(_req, res) {
    res.json(await authBll.getStatus());
  }
  async register(req, res) {
    if (!authBll.checkRateLimit(req.ip || req.socket.remoteAddress || "")) {
      res.status(429).json({ error: "Too many authentication attempts. Please wait a minute." });
      return;
    }
    try {
      const result = await authBll.register({
        username: String(req.body?.username || ""),
        password: String(req.body?.password || ""),
        display_name: typeof req.body?.display_name === "string" ? req.body.display_name : void 0,
        email: typeof req.body?.email === "string" ? req.body.email : void 0
      });
      setSessionCookie(req, res, result.token);
      res.status(201).json(result);
    } catch (err) {
      const status = err && typeof err === "object" && "status" in err && typeof err.status === "number" ? err.status : 400;
      res.status(status).json({ error: err instanceof Error ? err.message : "Registration failed." });
    }
  }
  async login(req, res) {
    if (!authBll.checkRateLimit(req.ip || req.socket.remoteAddress || "")) {
      res.status(429).json({ error: "Too many authentication attempts. Please wait a minute." });
      return;
    }
    try {
      const result = await authBll.login({
        username: String(req.body?.username || ""),
        password: String(req.body?.password || "")
      });
      setSessionCookie(req, res, result.token);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : "Sign-in failed." });
    }
  }
  async me(req, res) {
    const u = req.authUser;
    res.json(await authBll.getCurrentProfile(u));
  }
  async logout(req, res) {
    const u = req.authUser;
    clearSessionCookie(req, res);
    res.json(await authBll.logout(u.jti, u.exp));
  }
  async unlockReplay(req, res) {
    const u = req.authUser;
    res.json(await authBll.unlockReplay(u.id));
  }
  async listUsers(_req, res) {
    res.json(await authBll.listUsersForOwner());
  }
  async getIntegrations(req, res) {
    const u = req.authUser;
    res.json(await authBll.getUserIntegrations(u.id, u.role, u.replay_unlocked));
  }
  async updateIntegrations(req, res) {
    const u = req.authUser;
    const b = req.body || {};
    res.json(
      await authBll.updateUserIntegrations(u.id, u.role, u.replay_unlocked, {
        upstox_access_token: typeof b.upstox_access_token === "string" ? b.upstox_access_token : void 0,
        upstox_api_key: typeof b.upstox_api_key === "string" ? b.upstox_api_key : void 0,
        upstox_api_secret: typeof b.upstox_api_secret === "string" ? b.upstox_api_secret : void 0,
        upstox_redirect_uri: typeof b.upstox_redirect_uri === "string" ? b.upstox_redirect_uri : void 0,
        telegram_bot_token: typeof b.telegram_bot_token === "string" ? b.telegram_bot_token : void 0,
        telegram_chat_id: typeof b.telegram_chat_id === "string" ? b.telegram_chat_id : void 0,
        mssql_connection_string: typeof b.mssql_connection_string === "string" ? b.mssql_connection_string : void 0
      })
    );
  }
  async deleteIntegration(req, res) {
    const u = req.authUser;
    const kind = String(req.params.kind);
    if (kind !== "upstox" /* UPSTOX */ && kind !== "telegram" /* TELEGRAM */ && kind !== "mssql" /* MSSQL */) {
      res.status(400).json({ error: "Invalid integration kind." });
      return;
    }
    res.json(await authBll.removeUserIntegration(u.id, u.role, u.replay_unlocked, kind));
  }
  async deleteAllIntegrations(req, res) {
    const u = req.authUser;
    res.json(await authBll.removeAllUserIntegrations(u.id, u.role, u.replay_unlocked));
  }
};
var authController = new AuthController();

// server/dal/trading.dal.ts
import { and as and2, asc as asc4, count as count4, desc as desc2, eq as eq6 } from "drizzle-orm";
var TradingDal = class {
  async listPositionsByUser(userId) {
    const rows = await db.select().from(paperPositions).where(eq6(paperPositions.userId, userId)).orderBy(desc2(paperPositions.id));
    return rows.map(serializePosition);
  }
  async findPositionByIdForUser(id, userId) {
    const [row] = await db.select().from(paperPositions).where(and2(eq6(paperPositions.id, id), eq6(paperPositions.userId, userId)));
    return row ?? null;
  }
  async updatePositionBracket(id, userId, stopLoss, targetPrice) {
    const [updated] = await db.update(paperPositions).set({ stopLoss, targetPrice }).where(and2(eq6(paperPositions.id, id), eq6(paperPositions.userId, userId))).returning();
    return updated ? serializePosition(updated) : null;
  }
  async listTradesByUser(userId, limit, ascending = false) {
    const orderExpr = ascending ? asc4(paperTrades.id) : desc2(paperTrades.id);
    const query = db.select().from(paperTrades).where(eq6(paperTrades.userId, userId)).orderBy(orderExpr);
    const rows = limit ? await query.limit(limit) : await query;
    return rows.map(serializeTrade);
  }
  async listTradeModeSummaries(userId) {
    return db.select({ mode: paperTrades.mode, netPnl: paperTrades.netPnl, totalCharges: paperTrades.totalCharges }).from(paperTrades).where(eq6(paperTrades.userId, userId));
  }
  async listDecisionsByUser(userId, limit = 150, ascending = false) {
    const orderExpr = ascending ? asc4(decisionLogs.id) : desc2(decisionLogs.id);
    const rows = await db.select().from(decisionLogs).where(eq6(decisionLogs.userId, userId)).orderBy(orderExpr).limit(limit);
    return rows.map(serializeDecision);
  }
  async listDecisionEventSummaries(userId) {
    return db.select({ eventType: decisionLogs.eventType, reasoning: decisionLogs.reasoning }).from(decisionLogs).where(eq6(decisionLogs.userId, userId));
  }
  async countDecisionsByUser(userId) {
    const [agg] = await db.select({ cnt: count4() }).from(decisionLogs).where(eq6(decisionLogs.userId, userId));
    return Number(agg?.cnt ?? 0);
  }
  async insertDecision(eventType, symbol, price, reasoning, mode, userId) {
    await logDecision(eventType, symbol, price, reasoning, mode, userId);
  }
  async getRiskConfig(userId) {
    return getRiskConfig(userId);
  }
  async updateRiskConfigFields(userId, fields) {
    await getRiskConfig(userId);
    await db.update(riskConfigs).set({
      ...fields,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq6(riskConfigs.userId, userId));
    return getRiskConfig(userId);
  }
  async insertStrategyRun(userId, runType, symbol, paramsJson, summaryJson) {
    await db.insert(strategyRuns).values({
      userId,
      runType,
      symbol,
      paramsJson,
      summaryJson,
      createdAt: /* @__PURE__ */ new Date()
    });
  }
  async listStrategyRuns(userId, limit = 40, ascending = false) {
    const orderExpr = ascending ? asc4(strategyRuns.id) : desc2(strategyRuns.id);
    const rows = await db.select().from(strategyRuns).where(eq6(strategyRuns.userId, userId)).orderBy(orderExpr).limit(limit);
    return rows.map(serializeStrategyRun);
  }
  async listRawStrategyRuns(userId, limit = 200) {
    return db.select().from(strategyRuns).where(eq6(strategyRuns.userId, userId)).orderBy(desc2(strategyRuns.id)).limit(limit);
  }
  async countStrategyRunsByUser(userId) {
    const [agg] = await db.select({ cnt: count4() }).from(strategyRuns).where(eq6(strategyRuns.userId, userId));
    return Number(agg?.cnt ?? 0);
  }
  async listCustomStrategies(userId) {
    return db.select().from(customStrategies).where(eq6(customStrategies.userId, userId)).orderBy(desc2(customStrategies.updatedAt), desc2(customStrategies.id));
  }
  async findCustomStrategy(id, userId) {
    const [row] = await db.select().from(customStrategies).where(and2(eq6(customStrategies.id, id), eq6(customStrategies.userId, userId)));
    return row ?? null;
  }
  async createCustomStrategy(input) {
    const now = /* @__PURE__ */ new Date();
    const [inserted] = await db.insert(customStrategies).values({
      userId: input.userId,
      name: input.name,
      description: input.description,
      symbolDefault: input.symbolDefault,
      code: input.code,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now
    }).returning();
    return inserted;
  }
  async updateCustomStrategy(id, userId, patch) {
    const [updated] = await db.update(customStrategies).set({ ...patch, updatedAt: /* @__PURE__ */ new Date() }).where(and2(eq6(customStrategies.id, id), eq6(customStrategies.userId, userId))).returning();
    return updated ?? null;
  }
  async deleteCustomStrategy(id, userId) {
    await db.delete(customStrategies).where(and2(eq6(customStrategies.id, id), eq6(customStrategies.userId, userId)));
  }
};
var tradingDal = new TradingDal();

// server/bll/system.bll.ts
var SystemBll = class {
  getHealth() {
    return {
      ok: true,
      paper_trading_only: PAPER_TRADING_ONLY,
      db_engine: isMssqlConnected() ? "mssql" : "in_memory_fallback"
    };
  }
  async getSystemDefaults(u) {
    const integ = await getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked);
    const dbPath = getDbDisplayPath();
    return {
      paper_trading_only: PAPER_TRADING_ONLY,
      db_path: dbPath,
      defaults: [
        { key: "CAPITAL_PER_STOCK", value: String(Number(process.env.CAPITAL_PER_STOCK) || 1e4), source: process.env.CAPITAL_PER_STOCK ? "env" : "default", note: "Capital allocation ceiling per trade plan" },
        { key: "NET_TARGET_PER_TRADE", value: String(Number(process.env.NET_TARGET_PER_TRADE) || 100), source: process.env.NET_TARGET_PER_TRADE ? "env" : "default", note: "Default daily net profit target after NSE charges" },
        { key: "MAX_OPEN_POSITIONS", value: String(Math.max(1, Math.min(3, Number(process.env.MAX_OPEN_POSITIONS) || 3))), source: process.env.MAX_OPEN_POSITIONS ? "env" : "default", note: "Concurrent simulated intraday positions cap" },
        { key: "PAPER_SLIPPAGE_BPS", value: String(Number(process.env.PAPER_SLIPPAGE_BPS) || 5), source: process.env.PAPER_SLIPPAGE_BPS ? "env" : "default", note: "Conservative execution slippage per side (bps)" },
        { key: "DATABASE_ENGINE", value: dbPath, source: isMssqlConnected() ? "mssql" : "fallback", note: isMssqlConnected() ? "Connected to Microsoft SQL Server (parameterized T-SQL)" : "In-memory preview mode (connect MSSQL locally via MSSQL_CONNECTION_STRING)" },
        { key: "PAPER_TRADING_ONLY", value: "true", source: "locked", note: "Hard-locked safety guardrail \u2014 live broker orders disabled" }
      ],
      secrets: [
        { key: "UPSTOX_ACCESS_TOKEN", configured: integ.has_upstox_token, required: false, note: "Save your own encrypted Upstox token or generate via OAuth in Integrations" },
        { key: "TELEGRAM_BOT_TOKEN", configured: integ.has_telegram, required: false, note: "Save your own encrypted Telegram bot token in Integrations" },
        { key: "TELEGRAM_CHAT_ID", configured: integ.has_telegram, required: false, note: "Your Telegram chat ID authorized for alerts & commands" },
        { key: "MSSQL_CONNECTION_STRING", configured: Boolean(process.env.MSSQL_CONNECTION_STRING || integ.has_mssql), required: true, note: "Primary Microsoft SQL Server connection string (uses in-memory fallback if unreachable)" }
      ]
    };
  }
  async getOverview(u) {
    const [cfg, stats, positions, recentDecisions, allTrades, customStratRows, integ] = await Promise.all([
      tradingDal.getRiskConfig(u.id),
      getTodayNetStats(u.id),
      tradingDal.listPositionsByUser(u.id),
      tradingDal.listDecisionsByUser(u.id, 20),
      tradingDal.listTradeModeSummaries(u.id),
      tradingDal.listCustomStrategies(u.id),
      getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked)
    ]);
    const computeModeSummary = (targetMode) => {
      const modeTrades = allTrades.filter((t) => (t.mode === "live" /* LIVE */ ? "live" /* LIVE */ : "replay" /* REPLAY */) === targetMode);
      const modePos = positions.filter((p) => (p.mode === "live" /* LIVE */ ? "live" /* LIVE */ : "replay" /* REPLAY */) === targetMode);
      const realizedNet = modeTrades.reduce((a, t) => a + Number(t.netPnl || 0), 0);
      const totalCharges = modeTrades.reduce((a, t) => a + Number(t.totalCharges || 0), 0);
      const wins = modeTrades.filter((t) => Number(t.netPnl || 0) > 0).length;
      const unrealized = modePos.reduce((a, p) => {
        const dir = p.direction === "SHORT" /* SHORT */ ? -1 : 1;
        const qty = Number(p.qty || 0);
        const gross = (Number(p.current_price || p.entry_price) - Number(p.entry_price)) * qty * dir;
        return a + gross;
      }, 0);
      return {
        realized_net: Math.round(realizedNet * 100) / 100,
        unrealized_est: Math.round(unrealized * 100) / 100,
        total_charges: Math.round(totalCharges * 100) / 100,
        closed_trades: modeTrades.length,
        open_positions: modePos.length,
        win_rate: modeTrades.length ? Math.round(wins / modeTrades.length * 1e3) / 10 : 0
      };
    };
    const upstoxSummary = {
      paper_trading_only: true,
      has_token: integ.has_upstox_token,
      token_masked: integ.upstox_token_masked,
      has_api_key: integ.has_upstox_api_key,
      has_api_secret: integ.has_upstox_api_secret,
      redirect_uri: integ.upstox_redirect_uri,
      notifier_webhook_url: "/api/upstox/notifier",
      user_id: integ.upstox_user_id,
      token_exp: integ.upstox_token_exp,
      token_expired: integ.upstox_token_expired,
      remaining_minutes: 0,
      last_status: integ.has_upstox_token ? "saved_encrypted" : "not_configured",
      last_checked: integ.updated_at
    };
    return {
      paper_trading_only: PAPER_TRADING_ONLY,
      db_path: getDbDisplayPath(),
      config: cfg,
      stats,
      mode_stats: {
        replay: computeModeSummary("replay" /* REPLAY */),
        live: computeModeSummary("live" /* LIVE */)
      },
      replay: getReplayState(),
      scenarios: REPLAY_SCENARIOS,
      universe: NSE_UNIVERSE.map((i) => {
        const vc = getVisibleCandles(i.symbol);
        const open = vc.length ? vc[0].open : i.base_price;
        const ltp = vc.length ? vc[vc.length - 1].close : i.base_price;
        const changePct = open > 0 ? Math.round((ltp - open) / open * 1e4) / 100 : 0;
        return { ...i, ltp, change_pct: changePct };
      }),
      positions,
      recent_decisions: recentDecisions,
      upstox: upstoxSummary,
      live_feed: getLiveFeedStatus(),
      telegram: { configured: integ.has_telegram, polling_active: false },
      custom_strategies: customStratRows.map((cs) => ({
        id: cs.id,
        name: cs.name,
        description: cs.description,
        symbol_default: cs.symbolDefault,
        is_active: cs.isActive,
        last_result: cs.lastResultJson ?? null
      }))
    };
  }
};
var systemBll = new SystemBll();

// server/controllers/system.controller.ts
var SystemController = class {
  health(_req, res) {
    res.json(systemBll.getHealth());
  }
  async defaults(req, res) {
    const u = req.authUser;
    res.json(await systemBll.getSystemDefaults(u));
  }
  stream(req, res) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    const send = (event, data) => {
      res.write(`event: ${event}
data: ${JSON.stringify(data)}

`);
    };
    send("connected", { paper_trading_only: PAPER_TRADING_ONLY, replay: getReplayState() });
    const unsub = subscribeEvents(send);
    const keepAlive = setInterval(() => res.write(": ping\n\n"), 25e3);
    req.on("close", () => {
      clearInterval(keepAlive);
      unsub();
    });
  }
  async overview(req, res) {
    const u = req.authUser;
    res.json(await systemBll.getOverview(u));
  }
};
var systemController = new SystemController();

// server/bll/trading.bll.ts
var ALLOWED_BUILTIN_SET = new Set(BUILTIN_STRATEGY_KEYS);
var TradingBll = class {
  async placeOrder(userId, input) {
    const dir = input.direction.toUpperCase() === "SHORT" /* SHORT */ ? "SHORT" /* SHORT */ : "BUY" /* BUY */;
    const pos = await openPaperPosition({
      userId,
      symbol: input.symbol,
      direction: dir,
      qty: input.qty,
      leverage: input.leverage,
      stop_loss: input.stop_loss,
      target_price: input.target_price,
      trailing_trigger: input.trailing_trigger,
      strategy_tag: input.strategy_tag || "Manual Ticket",
      rationale: input.rationale || "User-initiated capital-aware bracket paper order."
    });
    return {
      ok: true,
      paper_trading_only: true,
      position: pos,
      stats: await getTodayNetStats(userId)
    };
  }
  async modifyPositionBracket(userId, positionId, stopLoss, targetPrice) {
    const existing = await tradingDal.findPositionByIdForUser(positionId, userId);
    if (!existing) return null;
    const sl = stopLoss !== void 0 ? stopLoss : Number(existing.stopLoss);
    const tp = targetPrice !== void 0 ? targetPrice : Number(existing.targetPrice);
    const updated = await tradingDal.updatePositionBracket(positionId, userId, sl, tp);
    await tradingDal.insertDecision(
      "MODIFY_BRACKET",
      existing.symbol,
      getLatestPrice(existing.symbol),
      `Updated SL to \u20B9${sl.toFixed(2)} and Target to \u20B9${tp.toFixed(2)}.`,
      existing.mode,
      userId
    );
    broadcast("positions_updated", { action: "modify", id: positionId });
    return { ok: true, position: updated };
  }
  async closePosition(userId, positionId) {
    const existing = await tradingDal.findPositionByIdForUser(positionId, userId);
    if (!existing) return null;
    const exitPrice = getLatestPrice(existing.symbol);
    const result = await closePaperPosition(positionId, exitPrice, "MANUAL_EXIT" /* MANUAL_EXIT */, userId);
    return { ok: true, result, stats: await getTodayNetStats(userId) };
  }
  async squareOffAll(userId) {
    const results = await squareOffAllPositions("MANUAL_SQUAREOFF_ALL" /* MANUAL_SQUAREOFF_ALL */, userId);
    return { ok: true, closed: results, stats: await getTodayNetStats(userId) };
  }
  async getJournal(userId) {
    const [trades, positions, decisions, stats, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId, 200),
      tradingDal.listPositionsByUser(userId),
      tradingDal.listDecisionsByUser(userId, 150),
      getTodayNetStats(userId),
      tradingDal.getRiskConfig(userId)
    ]);
    const ascTrades = [...trades].reverse();
    let eqVal = Number(cfg.capital_per_stock || 1e4);
    const equityCurve = [{ trade: 0, label: "Start", equity: Math.round(eqVal * 100) / 100 }];
    ascTrades.forEach((t, idx) => {
      eqVal += Number(t.net_pnl || 0);
      equityCurve.push({ trade: idx + 1, label: `${t.symbol} #${t.id}`, equity: Math.round(eqVal * 100) / 100 });
    });
    const buckets = ["09:15\u201310:00", "10:00\u201311:00", "11:00\u201312:30", "12:30\u201314:00", "14:00\u201315:15"];
    const heatmap = buckets.map((b) => ({ bucket: b, trades: 0, wins: 0, win_rate: 0, net_pnl: 0 }));
    for (const t of trades) {
      const dt = String(t.opened_at || "");
      const hhmm = dt.includes("T") ? dt.split("T")[1].slice(0, 5) : "10:30";
      let idx = 1;
      if (hhmm < "10:00") idx = 0;
      else if (hhmm < "11:00") idx = 1;
      else if (hhmm < "12:30") idx = 2;
      else if (hhmm < "14:00") idx = 3;
      else idx = 4;
      heatmap[idx].trades += 1;
      if (Number(t.net_pnl) > 0) heatmap[idx].wins += 1;
      heatmap[idx].net_pnl = Math.round((heatmap[idx].net_pnl + Number(t.net_pnl)) * 100) / 100;
    }
    for (const h of heatmap) {
      h.win_rate = h.trades ? Math.round(h.wins / h.trades * 1e3) / 10 : 0;
    }
    return { trades, positions, decisions, stats, equity_curve: equityCurve, heatmap };
  }
  async getStrategyStockAttribution(userId) {
    const [trades, runRows] = await Promise.all([
      tradingDal.listTradesByUser(userId),
      tradingDal.listRawStrategyRuns(userId, 200)
    ]);
    const buckets = /* @__PURE__ */ new Map();
    for (const t of trades) {
      const strategyTag = String(t.strategy_tag || "Manual");
      const symbol = String(t.symbol || "UNKNOWN").toUpperCase();
      const key = `${strategyTag}::${symbol}`;
      const net = Number(t.net_pnl || 0);
      const gross = Number(t.gross_pnl || 0);
      const charges = Number(t.total_charges || 0);
      const qty = Number(t.qty || 0);
      const leverage = Number(t.leverage || 1);
      const mode = String(t.mode || "replay" /* REPLAY */) === "live" /* LIVE */ ? "live" /* LIVE */ : "replay" /* REPLAY */;
      const direction = String(t.direction || "BUY" /* BUY */).toUpperCase();
      const closedAt = String(t.closed_at || "");
      let b = buckets.get(key);
      if (!b) {
        b = {
          key,
          strategy_tag: strategyTag,
          symbol,
          sector: String(t.sector || "NSE"),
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
          modes: /* @__PURE__ */ new Set(),
          directions: /* @__PURE__ */ new Set(),
          last_traded_at: closedAt,
          trades: []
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
        exit_reason: String(t.exit_reason || ""),
        rationale: String(t.rationale || ""),
        opened_at: String(t.opened_at || ""),
        closed_at: closedAt
      });
    }
    const parsedRuns = runRows.map((r) => ({
      id: r.id,
      run_type: r.runType || "backtest",
      symbol: (r.symbol || "").toUpperCase(),
      params: r.paramsJson ?? {},
      summary: r.summaryJson ?? {},
      created_at: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt)
    }));
    const groups = Array.from(buckets.values()).map((b) => ({
      key: b.key,
      strategy_tag: b.strategy_tag,
      symbol: b.symbol,
      sector: b.sector,
      trades_count: b.trades_count,
      wins: b.wins,
      losses: b.losses,
      win_rate: b.trades_count ? Math.round(b.wins / b.trades_count * 1e3) / 10 : 0,
      gross_pnl: Math.round(b.gross_pnl * 100) / 100,
      total_charges: Math.round(b.total_charges * 100) / 100,
      net_pnl: Math.round(b.net_pnl * 100) / 100,
      avg_net: b.trades_count ? Math.round(b.net_pnl / b.trades_count * 100) / 100 : 0,
      best_trade: Math.round(b.best_trade * 100) / 100,
      worst_trade: Math.round(b.worst_trade * 100) / 100,
      avg_qty: b.trades_count ? Math.round(b.qty_sum / b.trades_count) : 0,
      avg_leverage: b.trades_count ? Math.round(b.leverage_sum / b.trades_count * 10) / 10 : 1,
      modes: Array.from(b.modes),
      directions: Array.from(b.directions),
      last_traded_at: b.last_traded_at,
      trades: b.trades,
      matching_runs: parsedRuns.filter((r) => r.symbol === b.symbol).slice(0, 5)
    })).sort((a, b) => b.net_pnl - a.net_pnl);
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
        best_combo: groups[0] ? { strategy_tag: groups[0].strategy_tag, symbol: groups[0].symbol, net_pnl: groups[0].net_pnl } : null,
        worst_combo: groups.length > 0 ? (() => {
          const worst = [...groups].sort((a, b) => a.net_pnl - b.net_pnl)[0];
          return { strategy_tag: worst.strategy_tag, symbol: worst.symbol, net_pnl: worst.net_pnl };
        })() : null
      }
    };
  }
  calculateFees(input) {
    const entry = Number(input.entry_price || 1e3);
    const exit = Number(input.exit_price || 1010);
    const qty = Math.max(1, Math.floor(Number(input.qty || 10)));
    const direction = String(input.direction || "BUY" /* BUY */).toUpperCase() === "SHORT" /* SHORT */ ? "SHORT" /* SHORT */ : "BUY" /* BUY */;
    const slippageBps = Math.max(0, Number(input.slippage_bps ?? 5));
    const targetNet = Number(input.target_net_profit ?? 100);
    const leverage = Math.max(1, Math.min(5, Number(input.leverage ?? 5)));
    const breakdown = computeNseIntradayCharges(entry, exit, qty, direction, slippageBps);
    const solved = solveTargetForNetProfit(entry, qty, targetNet, direction, slippageBps);
    return {
      capital_1x: Math.round(entry * qty * 100) / 100,
      margin_required: Math.round(entry * qty / leverage * 100) / 100,
      leverage,
      breakdown,
      solved_target: solved
    };
  }
  getReplayStatus() {
    return { replay: getReplayState(), scenarios: REPLAY_SCENARIOS };
  }
  async loadReplay(userId, scenario, cursor, windowInput) {
    return loadReplayScenario(scenario, cursor, userId, windowInput);
  }
  async stepReplay(userId, bars) {
    return stepReplayForward(bars, userId);
  }
  playReplay(userId, speed) {
    return startReplay(speed, userId);
  }
  pauseReplay() {
    return stopReplay();
  }
  changeReplaySpeed(speed) {
    return setReplaySpeed(speed);
  }
  async getRiskState(userId) {
    return { config: await tradingDal.getRiskConfig(userId), stats: await getTodayNetStats(userId) };
  }
  async updateRiskState(userId, b) {
    const cur = await tradingDal.getRiskConfig(userId);
    const nextWeights = b.strategy_weights && typeof b.strategy_weights === "object" ? b.strategy_weights : cur.strategy_weights;
    const killActive = b.kill_switch_active !== void 0 ? Boolean(b.kill_switch_active) : cur.kill_switch_active;
    const autoActive = killActive ? false : b.auto_trader_active !== void 0 ? Boolean(b.auto_trader_active) : cur.auto_trader_active;
    const trackedSymbols = Array.isArray(b.tracked_symbols) ? Array.from(
      new Set(
        b.tracked_symbols.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s)))
      )
    ) : cur.tracked_symbols;
    const autoBuiltinStrategies = Array.isArray(b.auto_builtin_strategies) ? Array.from(
      new Set(b.auto_builtin_strategies.map((x) => String(x)).filter((x) => ALLOWED_BUILTIN_SET.has(x)))
    ) : cur.auto_builtin_strategies;
    const autoStrategySource = b.auto_strategy_source === "custom_script" /* CUSTOM_SCRIPT */ ? "custom_script" /* CUSTOM_SCRIPT */ : b.auto_strategy_source === "predefined_selected" /* PREDEFINED_SELECTED */ ? "predefined_selected" /* PREDEFINED_SELECTED */ : b.auto_strategy_source === "builtin_confluence" /* BUILTIN_CONFLUENCE */ ? "builtin_confluence" /* BUILTIN_CONFLUENCE */ : cur.auto_strategy_source;
    const autoCustomStrategyId = b.auto_custom_strategy_id !== void 0 ? b.auto_custom_strategy_id === null || b.auto_custom_strategy_id === "" ? null : Number(b.auto_custom_strategy_id) : cur.auto_custom_strategy_id;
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
      dailyGoalLockEnabled: b.daily_goal_lock_enabled !== void 0 ? Boolean(b.daily_goal_lock_enabled) : cur.daily_goal_lock_enabled,
      trailingStopEnabled: b.trailing_stop_enabled !== void 0 ? Boolean(b.trailing_stop_enabled) : cur.trailing_stop_enabled,
      regimeFilterEnabled: b.regime_filter_enabled !== void 0 ? Boolean(b.regime_filter_enabled) : cur.regime_filter_enabled,
      killSwitchActive: killActive,
      killSwitchReason: killActive ? String(b.kill_switch_reason || cur.kill_switch_reason || "Manual emergency lock") : "",
      dailyGoalLocked: b.daily_goal_locked !== void 0 ? Boolean(b.daily_goal_locked) : cur.daily_goal_locked,
      autoTraderActive: autoActive,
      autoDataMode: b.auto_data_mode === "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ ? "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ : b.auto_data_mode === "replay_paper" /* REPLAY_PAPER */ ? "replay_paper" /* REPLAY_PAPER */ : cur.auto_data_mode,
      onlySellOnProfit: b.only_sell_on_profit !== void 0 ? Boolean(b.only_sell_on_profit) : cur.only_sell_on_profit,
      enforceMisCutoff: b.enforce_mis_cutoff !== void 0 ? Boolean(b.enforce_mis_cutoff) : cur.enforce_mis_cutoff,
      liveFeedIntervalMs: Math.max(100, Math.min(1e4, Number(b.live_feed_interval_ms ?? cur.live_feed_interval_ms))),
      autoStrategySource,
      autoBuiltinStrategies: autoBuiltinStrategies.length ? autoBuiltinStrategies : cur.auto_builtin_strategies,
      autoCustomStrategyId,
      trackedSymbols,
      strategyWeights: nextWeights
    });
    if (b.kill_switch_active === true) {
      stopLiveFeed();
      await squareOffAllPositions("KILL_SWITCH_EXIT" /* KILL_SWITCH_EXIT */, userId);
      await tradingDal.insertDecision(
        "KILL_SWITCH",
        "",
        null,
        "Emergency Kill Switch triggered manually. Open positions squared off and auto-trading locked.",
        getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
        userId
      );
      void sendTelegramAlert("EMERGENCY KILL SWITCH engaged in ArthaPaper. All paper positions squared off.", "KILL_SWITCH");
    } else if (b.kill_switch_active === false && cur.kill_switch_active) {
      await tradingDal.insertDecision(
        "KILL_SWITCH_RESET",
        "",
        null,
        "Risk Kill Switch manually reset by user.",
        getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
        userId
      );
    }
    const updatedCfg = await tradingDal.getRiskConfig(userId);
    broadcast("config_updated", updatedCfg);
    return { config: updatedCfg, stats: await getTodayNetStats(userId) };
  }
  getLiveFeedState() {
    return getLiveFeedStatus();
  }
  async startLiveFeed(userId, requestedInterval) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const intervalMs = Number(requestedInterval || cfg.live_feed_interval_ms || 1e3);
    return startLiveFeed(intervalMs, userId);
  }
  stopLiveFeed() {
    return stopLiveFeed();
  }
  async startAutoTrader(userId, b) {
    const cur = await tradingDal.getRiskConfig(userId);
    const trackedSymbols = Array.isArray(b.tracked_symbols) ? Array.from(
      new Set(
        b.tracked_symbols.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s)))
      )
    ) : cur.tracked_symbols;
    const capital = Math.max(500, Number(b.capital_per_stock ?? cur.capital_per_stock));
    const dailyGoal = Math.max(1, Number(b.daily_profit_goal ?? cur.daily_profit_goal));
    const maxOpen = Math.max(1, Math.min(10, Number(b.max_open_positions ?? (trackedSymbols.length || cur.max_open_positions))));
    const leverage = Math.max(1, Math.min(5, Number(b.leverage ?? cur.leverage)));
    const riskTier = String(b.risk_tier ?? cur.risk_tier);
    const onlySellOnProfit = b.only_sell_on_profit !== void 0 ? Boolean(b.only_sell_on_profit) : cur.only_sell_on_profit;
    const enforceMis = b.enforce_mis_cutoff !== void 0 ? Boolean(b.enforce_mis_cutoff) : cur.enforce_mis_cutoff;
    const autoDataMode = b.auto_data_mode === "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ ? "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ : "replay_paper" /* REPLAY_PAPER */;
    const intervalMs = Math.max(100, Math.min(1e4, Number(b.live_feed_interval_ms ?? cur.live_feed_interval_ms ?? 1e3)));
    const autoStrategySource = b.auto_strategy_source === "custom_script" /* CUSTOM_SCRIPT */ ? "custom_script" /* CUSTOM_SCRIPT */ : b.auto_strategy_source === "predefined_selected" /* PREDEFINED_SELECTED */ ? "predefined_selected" /* PREDEFINED_SELECTED */ : b.auto_strategy_source === "builtin_confluence" /* BUILTIN_CONFLUENCE */ ? "builtin_confluence" /* BUILTIN_CONFLUENCE */ : cur.auto_strategy_source;
    const autoBuiltinStrategies = Array.isArray(b.auto_builtin_strategies) ? Array.from(
      new Set(b.auto_builtin_strategies.map((x) => String(x)).filter((x) => ALLOWED_BUILTIN_SET.has(x)))
    ) : cur.auto_builtin_strategies;
    const autoCustomStrategyId = b.auto_custom_strategy_id !== void 0 ? b.auto_custom_strategy_id === null || b.auto_custom_strategy_id === "" ? null : Number(b.auto_custom_strategy_id) : cur.auto_custom_strategy_id;
    if (autoStrategySource === "custom_script" /* CUSTOM_SCRIPT */ && !autoCustomStrategyId) {
      throw new Error("Select one of your saved Custom Python strategies before starting.");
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
      autoTraderActive: true
    });
    const stratLabel = autoStrategySource === "custom_script" /* CUSTOM_SCRIPT */ ? `Custom Script #${autoCustomStrategyId}` : autoStrategySource === "predefined_selected" /* PREDEFINED_SELECTED */ ? `Predefined (${autoBuiltinStrategies.join(", ")})` : "All 6 Built-in Confluence";
    await tradingDal.insertDecision(
      "AUTO_ARMED",
      "",
      null,
      `Started Auto-Trader (${autoDataMode === "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ ? "Live Upstox Quotes -> Paper" : "Replay Test -> Paper"}) | Strategy: ${stratLabel} | Capital \u20B9${capital} | Goal \u20B9${dailyGoal} | ${trackedSymbols.length || cur.tracked_symbols.length} tracked stock(s) | ${onlySellOnProfit ? "Wait-for-Profit exit" : "Bracket SL/TP exit"}.`,
      autoDataMode === "live_upstox_paper" /* LIVE_UPSTOX_PAPER */ ? "live" /* LIVE */ : "replay" /* REPLAY */,
      userId
    );
    if (autoDataMode === "live_upstox_paper" /* LIVE_UPSTOX_PAPER */) {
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
    broadcast("config_updated", updatedCfg);
    return {
      config: updatedCfg,
      stats: await getTodayNetStats(userId),
      live_feed: getLiveFeedStatus(),
      replay: getReplayState()
    };
  }
  async stopAutoTrader(userId) {
    const updatedCfg = await tradingDal.updateRiskConfigFields(userId, { autoTraderActive: false });
    stopReplay();
    stopLiveFeed();
    await tradingDal.insertDecision(
      "AUTO_PAUSED",
      "",
      null,
      "Auto-Trader stopped manually. Open paper positions remain tracked.",
      getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
      userId
    );
    broadcast("config_updated", updatedCfg);
    return {
      config: updatedCfg,
      stats: await getTodayNetStats(userId),
      live_feed: getLiveFeedStatus(),
      replay: getReplayState()
    };
  }
  async getTopPicks(userId, query) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    const scope = query.scope || "all";
    const capital = Math.max(500, Number(query.capital || cfg.capital_per_stock || 1e4));
    const leverage = Math.max(1, Math.min(5, Number(query.leverage || cfg.leverage || 5)));
    const slippageBps = Number(cfg.paper_slippage_bps || 5);
    const pool = scope === "tracked" && cfg.tracked_symbols.length ? NSE_UNIVERSE.filter((i) => cfg.tracked_symbols.includes(i.symbol)) : NSE_UNIVERSE;
    const scan = await runPythonJson("intraday_scanner.py", {
      strategy_weights: cfg.strategy_weights,
      instruments: pool.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || []
      }))
    });
    const picks = scan.stocks.map((s) => {
      const qty = Math.max(1, Math.floor(capital * leverage / Math.max(s.ltp, 1)));
      const ch = computeNseIntradayCharges(s.ltp, s.suggested_target, qty, s.direction, slippageBps);
      const slCh = computeNseIntradayCharges(s.ltp, s.suggested_sl, qty, s.direction, slippageBps);
      const winningStrategies = Object.values(s.signals || {}).filter((sig) => s.direction === "BUY" /* BUY */ ? sig.signal > 0 : sig.signal < 0).map((sig) => ({ label: sig.label, note: sig.note }));
      const movePct = s.ltp > 0 ? Math.abs((s.suggested_target - s.ltp) / s.ltp * 100) : 0;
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
        margin_used: Math.round(s.ltp * qty / leverage * 100) / 100,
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
        is_tracked: cfg.tracked_symbols.includes(s.symbol)
      };
    }).sort((a, b) => b.confidence - a.confidence || b.expected_net_profit - a.expected_net_profit);
    return {
      overall_regime: scan.overall_regime,
      capital,
      leverage,
      scope,
      data_source: getReplayState().data_source,
      picks
    };
  }
};
var tradingBll = new TradingBll();

// server/controllers/trading.controller.ts
var TradingController = class {
  async placeOrder(req, res) {
    try {
      const uid = req.authUser.id;
      const result = await tradingBll.placeOrder(uid, {
        symbol: String(req.body?.symbol || ""),
        direction: String(req.body?.direction || "BUY"),
        qty: Number(req.body?.qty || 1),
        leverage: Number(req.body?.leverage || 5),
        stop_loss: Number(req.body?.stop_loss || 0),
        target_price: Number(req.body?.target_price || 0),
        trailing_trigger: req.body?.trailing_trigger ? Number(req.body.trailing_trigger) : void 0,
        strategy_tag: String(req.body?.strategy_tag || "Manual Ticket"),
        rationale: String(req.body?.rationale || "User-initiated capital-aware bracket paper order.")
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
  async updatePosition(req, res) {
    const uid = req.authUser.id;
    const id = Number(req.params.id);
    const result = await tradingBll.modifyPositionBracket(
      uid,
      id,
      req.body?.stop_loss !== void 0 ? Number(req.body.stop_loss) : void 0,
      req.body?.target_price !== void 0 ? Number(req.body.target_price) : void 0
    );
    if (!result) {
      res.status(404).json({ error: "Position not found" });
      return;
    }
    res.json(result);
  }
  async closePosition(req, res) {
    try {
      const uid = req.authUser.id;
      const result = await tradingBll.closePosition(uid, Number(req.params.id));
      if (!result) {
        res.status(404).json({ error: "Position not found" });
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
  async squareOffAll(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.squareOffAll(uid));
  }
  async journal(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.getJournal(uid));
  }
  async strategyStockAttribution(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.getStrategyStockAttribution(uid));
  }
  calculateFees(req, res) {
    res.json(tradingBll.calculateFees(req.body || {}));
  }
  replayStatus(_req, res) {
    res.json(tradingBll.getReplayStatus());
  }
  async loadReplay(req, res) {
    const uid = req.authUser.id;
    const scenario = req.body?.scenario || "trending_bull";
    const cursor = req.body?.cursor ? Number(req.body.cursor) : 24;
    const windowInput = {
      market_days: req.body?.market_days,
      start_date: req.body?.start_date,
      end_date: req.body?.end_date
    };
    res.json(await tradingBll.loadReplay(uid, scenario, cursor, windowInput));
  }
  async stepReplay(req, res) {
    const uid = req.authUser.id;
    const bars = Math.max(1, Math.min(10, Number(req.body?.bars || 1)));
    res.json(await tradingBll.stepReplay(uid, bars));
  }
  playReplay(req, res) {
    const uid = req.authUser.id;
    res.json(tradingBll.playReplay(uid, req.body?.speed ? Number(req.body.speed) : void 0));
  }
  pauseReplay(_req, res) {
    res.json(tradingBll.pauseReplay());
  }
  speedReplay(req, res) {
    res.json(tradingBll.changeReplaySpeed(Number(req.body?.speed || 4)));
  }
  async getRisk(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.getRiskState(uid));
  }
  async updateRisk(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.updateRiskState(uid, req.body || {}));
  }
  liveFeedStatus(_req, res) {
    res.json(tradingBll.getLiveFeedState());
  }
  async startLiveFeed(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.startLiveFeed(uid, req.body?.interval_ms ? Number(req.body.interval_ms) : void 0));
  }
  stopLiveFeed(_req, res) {
    res.json(tradingBll.stopLiveFeed());
  }
  async startAutoTrader(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.startAutoTrader(uid, req.body || {}));
  }
  async stopAutoTrader(req, res) {
    const uid = req.authUser.id;
    res.json(await tradingBll.stopAutoTrader(uid));
  }
  async topPicks(req, res) {
    const uid = req.authUser.id;
    res.json(
      await tradingBll.getTopPicks(uid, {
        scope: typeof req.query.scope === "string" ? req.query.scope : "all",
        capital: req.query.capital ? Number(req.query.capital) : void 0,
        leverage: req.query.leverage ? Number(req.query.leverage) : void 0
      })
    );
  }
};
var tradingController = new TradingController();

// server/bll/strategy.bll.ts
import fs from "fs";
import path2 from "path";
var BUILTIN_PYTHON_SCRIPTS = [
  {
    filename: "common.py",
    title: "Indicators & NSE MIS Fee Engine",
    category: "Core Math",
    description: "EMA, RSI, VWAP, ATR, ADX regime classifier, reverse-target solver, and statutory NSE intraday charge calculations."
  },
  {
    filename: "intraday_scanner.py",
    title: "6-Strategy Confluence Scanner",
    category: "Scanner",
    description: "Scores all tracked NSE symbols across VWAP, ORB, EMA 9/21, RSI, RVOL, and Mean Reversion."
  },
  {
    filename: "backtest_engine.py",
    title: "Bar-by-Bar Intraday Backtester",
    category: "Backtest",
    description: "Simulates intraday trades with trailing stop-loss, breakeven lock, 3:15 PM MIS square-off, and time-of-day heatmap."
  },
  {
    filename: "custom_runner.py",
    title: "AST-Sandboxed Custom Strategy Runner",
    category: "Sandbox",
    description: "Validates custom user Python code with AST allowlisting and simulates signals with exact NSE MIS fees."
  },
  {
    filename: "goal_planner.py",
    title: "Daily Net Profit Goal Planner",
    category: "Planner",
    description: "Builds Conservative, Balanced, and Aggressive trade legs solved for net-of-charges INR profit."
  },
  {
    filename: "optimizer_montecarlo.py",
    title: "Grid Optimizer & Monte Carlo Stress",
    category: "Optimization",
    description: "Sweeps indicator parameters and runs Monte Carlo trade-sequence resampling for drawdown bounds."
  },
  {
    filename: "strategy_arena.py",
    title: "Strategy Comparison Arena",
    category: "Comparison",
    description: "Benchmarks individual single-factor strategies head-to-head against combined confluence."
  },
  {
    filename: "portfolio_analytics.py",
    title: "Portfolio Correlation & VaR",
    category: "Risk",
    description: "Computes pairwise symbol return correlation matrix, sector exposure, and parametric intraday VaR."
  }
];
var STARTER_PYTHON_STRATEGY = `"""Custom NSE Intraday Strategy Template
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
function serializeCustomStrategy(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    symbol_default: row.symbolDefault,
    code: row.code,
    is_active: row.isActive,
    last_result: row.lastResultJson ?? null,
    created_at: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updated_at: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}
async function resolveSimulationCandles(symbolRaw, opts) {
  const inst = findInstrument(symbolRaw || "RELIANCE") || NSE_UNIVERSE[0];
  const replay = getReplayState();
  const activeWin = getReplayWindow();
  const hasWindowOverride = opts.market_days !== void 0 && opts.market_days !== null && opts.market_days !== "" || Boolean(opts.start_date) || Boolean(opts.end_date);
  const scenario = opts.scenario || replay.scenario;
  const winInput = {
    market_days: opts.market_days,
    start_date: opts.start_date,
    end_date: opts.end_date,
    fallback_days: activeWin.market_days,
    fallback_end_date: activeWin.end_date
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
        new Set(upstoxCandles.map((c) => c.date).filter(Boolean))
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
          data_source: "upstox_live",
          calendar_source: "upstox_historical",
          bars: upstoxCandles.length
        }
      };
    }
  }
  if (!opts.scenario && !hasWindowOverride && replay.data_source === "upstox_live") {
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
        data_source: "upstox_live",
        calendar_source: replay.calendar_source || calendarSource,
        bars: liveCandles.length
      }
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
      data_source: "replay_snapshot",
      calendar_source: calendarSource,
      bars: candles.length
    }
  };
}
var StrategyBll = class {
  getCandles(symbolRaw, full) {
    const symbol = (symbolRaw || "RELIANCE").toUpperCase();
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
        bars: candles.length
      },
      candles
    };
  }
  async runScanner(userId) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    const result = await runPythonJson("intraday_scanner.py", {
      strategy_weights: cfg.strategy_weights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || []
      }))
    });
    return { ...result, replay: getReplayState() };
  }
  async generateGoalPlan(userId, b) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const dailyProfitTarget = Math.max(1, Number(b.daily_profit_target ?? cfg.daily_profit_goal ?? 100));
    const riskTier = String(b.risk_tier ?? cfg.risk_tier ?? "balanced" /* BALANCED */).toLowerCase();
    const leverage = Math.max(1, Math.min(5, Number(b.leverage ?? cfg.leverage ?? 5)));
    const capitalLimit = b.capital_limit ? Number(b.capital_limit) : null;
    const slippageBps = Math.max(0, Math.min(50, Number(b.slippage_bps ?? cfg.paper_slippage_bps ?? 5)));
    const strategyWeights = b.strategy_weights || cfg.strategy_weights;
    const preferredSymbols = Array.isArray(b.preferred_symbols) ? b.preferred_symbols.map((s) => String(s).toUpperCase()).filter(Boolean) : [];
    const plannerMode = String(b.planner_mode || "goal_to_capital");
    const visible = getVisibleCandlesMap();
    const result = await runPythonJson("goal_planner.py", {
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
        candles: visible[i.symbol] || []
      }))
    });
    const scopeText = preferredSymbols.length ? `preferred: ${preferredSymbols.join(", ")}` : "auto-picked NSE universe";
    await tradingDal.insertDecision(
      "PLAN_GENERATED",
      preferredSymbols.length === 1 ? preferredSymbols[0] : "",
      null,
      `Generated multi-strategy plans (${plannerMode}) for \u20B9${dailyProfitTarget} daily net goal (${riskTier} risk, ${leverage}x MIS, ${scopeText}).`,
      getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
      userId
    );
    return { ...result, preferred_symbols: preferredSymbols, planner_mode: plannerMode, replay: getReplayState() };
  }
  async activateGoalPlan(userId, b) {
    const plan = b.plan;
    const armAuto = Boolean(b.arm_auto);
    const executeNow = Boolean(b.execute_now);
    const dailyGoal = Number(b.daily_profit_target || plan?.goal_target_net || 100);
    const riskTier = String(b.risk_tier || "balanced" /* BALANCED */);
    const leverage = Math.max(1, Math.min(5, Number(b.leverage || 5)));
    await tradingDal.updateRiskConfigFields(userId, {
      dailyProfitGoal: dailyGoal,
      netTargetPerTrade: dailyGoal,
      riskTier,
      leverage,
      dailyGoalLocked: false,
      autoTraderActive: armAuto,
      activePlanJson: JSON.stringify(plan || {})
    });
    const executed = [];
    if (executeNow && Array.isArray(plan?.legs)) {
      for (const leg of plan.legs) {
        try {
          const dir = String(leg.direction) === "SHORT" /* SHORT */ ? "SHORT" /* SHORT */ : "BUY" /* BUY */;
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
            rationale: Array.isArray(leg.strategy_reasons) ? leg.strategy_reasons.join(" ") : String(plan.title || "")
          });
          executed.push(pos);
        } catch (err) {
          await tradingDal.insertDecision(
            "SKIP",
            String(leg.symbol),
            Number(leg.entry_price || 0),
            err.message,
            getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
            userId
          );
        }
      }
    }
    if (armAuto) {
      await tradingDal.insertDecision(
        "AUTO_ARMED",
        "",
        null,
        `Goal Auto-Trader ARMED for \u20B9${dailyGoal} net daily target (${riskTier} risk).`,
        getReplayState().data_source === "upstox_live" ? "live" /* LIVE */ : "replay" /* REPLAY */,
        userId
      );
      void sendTelegramAlert(
        `ArthaPaper Auto-Trader ARMED \xB7 Goal: \u20B9${dailyGoal} net/day \xB7 Risk: ${riskTier} \xB7 PAPER_TRADING_ONLY=true`,
        "AUTO_ARMED"
      );
      if (!executeNow) {
        await runAutoTraderStep(userId);
      }
    }
    const updatedCfg = await tradingDal.getRiskConfig(userId);
    broadcast("config_updated", updatedCfg);
    return { config: updatedCfg, executed, stats: await getTodayNetStats(userId) };
  }
  async runBacktest(userId, symbolRaw, scenario, params, windowInput) {
    const sim = await resolveSimulationCandles(symbolRaw, {
      scenario,
      market_days: windowInput?.market_days ?? params.market_days,
      start_date: windowInput?.start_date ?? params.start_date,
      end_date: windowInput?.end_date ?? params.end_date
    });
    const result = await runPythonJson("backtest_engine.py", {
      symbol: sim.symbol,
      candles: sim.candles,
      params
    });
    await tradingDal.insertStrategyRun(
      userId,
      "backtest",
      sim.symbol,
      { ...params, market_window: sim.market_window },
      result.metrics || {}
    );
    return { symbol: sim.symbol, market_window: sim.market_window, ...result };
  }
  async runOptimize(userId, b) {
    const sim = await resolveSimulationCandles(String(b.symbol || "RELIANCE"), {
      scenario: b.scenario,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const result = await runPythonJson("optimizer_montecarlo.py", {
      mode: b.mode || "optimize",
      symbol: sim.symbol,
      candles: sim.candles,
      capital: Number(b.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      daily_goal: Number(b.daily_goal || cfg.daily_profit_goal || 100),
      iterations: Number(b.iterations || 500),
      params: b.params || {}
    });
    await tradingDal.insertStrategyRun(
      userId,
      String(b.mode || "optimize"),
      sim.symbol,
      { capital: b.capital, leverage: b.leverage, iterations: b.iterations, market_window: sim.market_window },
      result.monte_carlo?.summary || result.summary || {}
    );
    return { ...result, market_window: sim.market_window };
  }
  async listStrategyRuns(userId) {
    return { runs: await tradingDal.listStrategyRuns(userId, 20) };
  }
  getBuiltinPythonScripts() {
    const pyDir = path2.resolve(process.cwd(), "python");
    const scripts = BUILTIN_PYTHON_SCRIPTS.map((meta) => {
      const fullPath = path2.resolve(pyDir, meta.filename);
      if (!fullPath.startsWith(pyDir + path2.sep) || !fs.existsSync(fullPath)) {
        return { ...meta, code: "# Script not found", lines: 0, readonly: true };
      }
      const code = fs.readFileSync(fullPath, "utf8");
      return {
        ...meta,
        code,
        lines: code.split("\n").length,
        readonly: true
      };
    });
    return { scripts };
  }
  async listCustomStrategies(userId) {
    const rows = await tradingDal.listCustomStrategies(userId);
    return {
      strategies: rows.map(serializeCustomStrategy),
      starter_template: STARTER_PYTHON_STRATEGY
    };
  }
  async previewCustomStrategy(userId, b) {
    const code = String(b.code || "");
    const symbol = String(b.symbol || "RELIANCE").toUpperCase();
    if (!findInstrument(symbol)) {
      throw new Error(`Unknown symbol: ${symbol}`);
    }
    const sim = await resolveSimulationCandles(symbol, {
      scenario: b.scenario,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const params = {
      capital: Number(b.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      sl_atr_mult: Number(b.sl_atr_mult || 1.2),
      tp_atr_mult: Number(b.tp_atr_mult || 1.9),
      trailing_enabled: b.trailing_enabled !== false
    };
    const result = await runPythonJson(
      "custom_runner.py",
      { mode: "run", code, symbol: sim.symbol, candles: sim.candles, params },
      12e3
    );
    return { ...result, market_window: sim.market_window };
  }
  async createCustomStrategy(userId, b) {
    const name = String(b.name || "").trim().slice(0, 80);
    const description = String(b.description || "").trim().slice(0, 300);
    const symbolDefault = String(b.symbol_default || "RELIANCE").trim().toUpperCase();
    const code = String(b.code || "");
    if (!name) return { status: 400, body: { error: "Strategy name is required." } };
    if (!findInstrument(symbolDefault)) return { status: 400, body: { error: `Unknown default symbol: ${symbolDefault}` } };
    const validation = await runPythonJson(
      "custom_runner.py",
      { mode: "validate", code },
      8e3
    );
    if (!validation.valid) {
      return {
        status: 400,
        body: { error: validation.errors?.[0] || "Strategy failed sandbox validation.", errors: validation.errors || [] }
      };
    }
    const inserted = await tradingDal.createCustomStrategy({
      userId,
      name,
      description,
      symbolDefault,
      code,
      isActive: b.is_active !== false
    });
    return { status: 201, body: { strategy: serializeCustomStrategy(inserted) } };
  }
  async updateCustomStrategy(userId, id, b) {
    const existing = await tradingDal.findCustomStrategy(id, userId);
    if (!existing) return { status: 404, body: { error: "Custom strategy not found." } };
    const name = String(b.name ?? existing.name).trim().slice(0, 80);
    const description = String(b.description ?? existing.description).trim().slice(0, 300);
    const symbolDefault = String(b.symbol_default ?? existing.symbolDefault).trim().toUpperCase();
    const code = typeof b.code === "string" ? b.code : existing.code;
    const isActive = b.is_active !== void 0 ? Boolean(b.is_active) : existing.isActive;
    if (!name) return { status: 400, body: { error: "Strategy name cannot be empty." } };
    if (!findInstrument(symbolDefault)) return { status: 400, body: { error: `Unknown default symbol: ${symbolDefault}` } };
    const validation = await runPythonJson(
      "custom_runner.py",
      { mode: "validate", code },
      8e3
    );
    if (!validation.valid) {
      return {
        status: 400,
        body: { error: validation.errors?.[0] || "Strategy failed sandbox validation.", errors: validation.errors || [] }
      };
    }
    const updated = await tradingDal.updateCustomStrategy(id, userId, { name, description, symbolDefault, code, isActive });
    return { status: 200, body: { strategy: serializeCustomStrategy(updated) } };
  }
  async deleteCustomStrategy(userId, id) {
    await tradingDal.deleteCustomStrategy(id, userId);
    return { ok: true };
  }
  async runCustomStrategy(userId, id, b) {
    const existing = await tradingDal.findCustomStrategy(id, userId);
    if (!existing) return { status: 404, body: { error: "Custom strategy not found." } };
    const symbol = String(b.symbol || existing.symbolDefault || "RELIANCE").toUpperCase();
    if (!findInstrument(symbol)) return { status: 400, body: { error: `Unknown symbol: ${symbol}` } };
    const sim = await resolveSimulationCandles(symbol, {
      scenario: b.scenario,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const params = {
      capital: Number(b.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5),
      sl_atr_mult: Number(b.sl_atr_mult || 1.2),
      tp_atr_mult: Number(b.tp_atr_mult || 1.9),
      trailing_enabled: b.trailing_enabled !== false
    };
    const result = await runPythonJson(
      "custom_runner.py",
      { mode: "run", code: existing.code, symbol: sim.symbol, candles: sim.candles, params },
      12e3
    );
    if (!result.valid) {
      return {
        status: 400,
        body: { error: result.errors?.[0] || "Custom strategy execution failed.", ...result, market_window: sim.market_window }
      };
    }
    const updated = await tradingDal.updateCustomStrategy(id, userId, {
      lastResultJson: {
        symbol: sim.symbol,
        scenario: sim.market_window.scenario,
        market_window: sim.market_window,
        ran_at: (/* @__PURE__ */ new Date()).toISOString(),
        metrics: result.metrics || {}
      }
    });
    await tradingDal.insertStrategyRun(
      userId,
      `custom:${existing.name.slice(0, 40)}`,
      sim.symbol,
      { ...params, market_window: sim.market_window },
      result.metrics || {}
    );
    return {
      status: 200,
      body: { strategy: serializeCustomStrategy(updated), market_window: sim.market_window, ...result }
    };
  }
  async runStrategyArena(userId, b) {
    const sim = await resolveSimulationCandles(String(b.symbol || "RELIANCE"), {
      scenario: b.scenario,
      market_days: b.market_days,
      start_date: b.start_date,
      end_date: b.end_date
    });
    const cfg = await tradingDal.getRiskConfig(userId);
    const result = await runPythonJson("strategy_arena.py", {
      symbol: sim.symbol,
      candles: sim.candles,
      capital: Number(b.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(b.leverage || cfg.leverage || 5),
      slippage_bps: Number(b.slippage_bps || cfg.paper_slippage_bps || 5)
    });
    return { ...result, market_window: sim.market_window };
  }
};
var strategyBll = new StrategyBll();

// server/controllers/strategy.controller.ts
var StrategyController = class {
  candles(req, res) {
    res.json(strategyBll.getCandles(String(req.params.symbol || "RELIANCE"), req.query.full === "1"));
  }
  async scanner(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.runScanner(uid));
  }
  async goalPlan(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.generateGoalPlan(uid, req.body || {}));
  }
  async activateGoalPlan(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.activateGoalPlan(uid, req.body || {}));
  }
  async backtest(req, res) {
    const uid = req.authUser.id;
    res.json(
      await strategyBll.runBacktest(
        uid,
        String(req.body?.symbol || "RELIANCE"),
        req.body?.scenario,
        req.body?.params || {},
        {
          market_days: req.body?.market_days,
          start_date: req.body?.start_date,
          end_date: req.body?.end_date
        }
      )
    );
  }
  async optimize(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.runOptimize(uid, req.body || {}));
  }
  async listRuns(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.listStrategyRuns(uid));
  }
  listScripts(_req, res) {
    res.json(strategyBll.getBuiltinPythonScripts());
  }
  async listCustom(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.listCustomStrategies(uid));
  }
  async previewCustom(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.previewCustomStrategy(uid, req.body || {}));
  }
  async createCustom(req, res) {
    const uid = req.authUser.id;
    const out = await strategyBll.createCustomStrategy(uid, req.body || {});
    res.status(out.status).json(out.body);
  }
  async updateCustom(req, res) {
    const uid = req.authUser.id;
    const out = await strategyBll.updateCustomStrategy(uid, Number(req.params.id), req.body || {});
    res.status(out.status).json(out.body);
  }
  async deleteCustom(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.deleteCustomStrategy(uid, Number(req.params.id)));
  }
  async runCustom(req, res) {
    const uid = req.authUser.id;
    const out = await strategyBll.runCustomStrategy(uid, Number(req.params.id), req.body || {});
    res.status(out.status).json(out.body);
  }
  async arena(req, res) {
    const uid = req.authUser.id;
    res.json(await strategyBll.runStrategyArena(uid, req.body || {}));
  }
};
var strategyController = new StrategyController();

// server/bll/workspace.bll.ts
import fs3 from "fs";
import path4 from "path";

// server/dal/workspace.dal.ts
import { and as and3, asc as asc5, count as count5, desc as desc3, eq as eq7, max } from "drizzle-orm";
var WorkspaceDal = class {
  async listAlertsByUser(userId) {
    const rows = await db.select().from(priceAlerts).where(eq7(priceAlerts.userId, userId)).orderBy(desc3(priceAlerts.id));
    return rows.map(serializeAlert);
  }
  async countAlertsByUser(userId) {
    const [agg] = await db.select({ cnt: count5() }).from(priceAlerts).where(eq7(priceAlerts.userId, userId));
    return Number(agg?.cnt ?? 0);
  }
  async createAlert(input) {
    const [inserted] = await db.insert(priceAlerts).values({
      userId: input.userId,
      symbol: input.symbol,
      conditionType: input.conditionType,
      threshold: input.threshold,
      note: input.note,
      active: true,
      triggered: false,
      createdAt: /* @__PURE__ */ new Date()
    }).returning();
    return serializeAlert(inserted);
  }
  async findAlert(id, userId) {
    const [row] = await db.select().from(priceAlerts).where(and3(eq7(priceAlerts.id, id), eq7(priceAlerts.userId, userId)));
    return row ?? null;
  }
  async updateAlert(id, userId, active, reset) {
    const [updated] = await db.update(priceAlerts).set(reset ? { active, triggered: false, triggeredAt: null, triggeredPrice: null } : { active }).where(and3(eq7(priceAlerts.id, id), eq7(priceAlerts.userId, userId))).returning();
    return updated ? serializeAlert(updated) : null;
  }
  async deleteAlert(id, userId) {
    await db.delete(priceAlerts).where(and3(eq7(priceAlerts.id, id), eq7(priceAlerts.userId, userId)));
  }
  async listWatchlists(userId) {
    return db.select().from(watchlists).where(eq7(watchlists.userId, userId)).orderBy(asc5(watchlists.id));
  }
  async findWatchlist(id, userId) {
    const [row] = await db.select().from(watchlists).where(and3(eq7(watchlists.id, id), eq7(watchlists.userId, userId)));
    return row ?? null;
  }
  async createWatchlist(userId, name, description, symbols) {
    const now = /* @__PURE__ */ new Date();
    const [inserted] = await db.insert(watchlists).values({ userId, name, description, symbolsJson: symbols, createdAt: now, updatedAt: now }).returning();
    return inserted;
  }
  async updateWatchlist(id, userId, name, description, symbols) {
    const now = /* @__PURE__ */ new Date();
    await db.update(watchlists).set({ name, description, symbolsJson: symbols, updatedAt: now }).where(and3(eq7(watchlists.id, id), eq7(watchlists.userId, userId)));
    return now;
  }
  async deleteWatchlist(id, userId) {
    await db.delete(watchlists).where(and3(eq7(watchlists.id, id), eq7(watchlists.userId, userId)));
  }
  async listPlaybookNotes(userId) {
    const rows = await db.select().from(playbookNotes).where(eq7(playbookNotes.userId, userId)).orderBy(desc3(playbookNotes.id));
    return rows.map(serializePlaybookNote);
  }
  async findPlaybookNote(id, userId) {
    const [row] = await db.select().from(playbookNotes).where(and3(eq7(playbookNotes.id, id), eq7(playbookNotes.userId, userId)));
    return row ?? null;
  }
  async createPlaybookNote(userId, title, category, symbol, content) {
    const now = /* @__PURE__ */ new Date();
    const [inserted] = await db.insert(playbookNotes).values({ userId, title, category, symbol, content, createdAt: now, updatedAt: now }).returning();
    return serializePlaybookNote(inserted);
  }
  async updatePlaybookNote(id, userId, title, category, symbol, content) {
    const [updated] = await db.update(playbookNotes).set({ title, category, symbol, content, updatedAt: /* @__PURE__ */ new Date() }).where(and3(eq7(playbookNotes.id, id), eq7(playbookNotes.userId, userId))).returning();
    return updated ? serializePlaybookNote(updated) : null;
  }
  async deletePlaybookNote(id, userId) {
    await db.delete(playbookNotes).where(and3(eq7(playbookNotes.id, id), eq7(playbookNotes.userId, userId)));
  }
  async listRoutines(userId) {
    const rows = await db.select().from(dailyRoutines).where(eq7(dailyRoutines.userId, userId)).orderBy(asc5(dailyRoutines.sortOrder), asc5(dailyRoutines.id));
    return rows.map(serializeRoutine);
  }
  async createRoutine(userId, phase, title, detail) {
    const [maxRow] = await db.select({ m: max(dailyRoutines.sortOrder) }).from(dailyRoutines).where(eq7(dailyRoutines.userId, userId));
    const nextOrder = Number(maxRow?.m ?? 0) + 1;
    const [inserted] = await db.insert(dailyRoutines).values({ userId, phase, title, detail, completed: false, sortOrder: nextOrder, updatedAt: /* @__PURE__ */ new Date() }).returning();
    return serializeRoutine(inserted);
  }
  async updateRoutineCompleted(id, userId, completed) {
    const [updated] = await db.update(dailyRoutines).set({ completed, updatedAt: /* @__PURE__ */ new Date() }).where(and3(eq7(dailyRoutines.id, id), eq7(dailyRoutines.userId, userId))).returning();
    return updated ? serializeRoutine(updated) : null;
  }
  async deleteRoutine(id, userId) {
    await db.delete(dailyRoutines).where(and3(eq7(dailyRoutines.id, id), eq7(dailyRoutines.userId, userId)));
  }
  async resetRoutines(userId) {
    await db.update(dailyRoutines).set({ completed: false, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(dailyRoutines.userId, userId));
    return this.listRoutines(userId);
  }
};
var workspaceDal = new WorkspaceDal();

// server/sourceArchive.ts
import fs2 from "fs";
import path3 from "path";
import zlib from "zlib";
var EXCLUDED_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  ".git",
  "dist",
  ".aistudio",
  ".angular",
  "out-tsc",
  "__pycache__",
  "drizzle",
  "data"
]);
var EXCLUDED_FILE_NAMES = /* @__PURE__ */ new Set([
  "server.js",
  ".DS_Store"
]);
function isExcludedFile(name) {
  if (EXCLUDED_FILE_NAMES.has(name)) return true;
  if (name === ".env" || name.startsWith(".env.")) {
    return name !== ".env.example";
  }
  if (name.endsWith(".pyc") || name.endsWith(".sqlite3") || name.endsWith(".sqlite3-wal") || name.endsWith(".sqlite3-shm")) {
    return true;
  }
  return false;
}
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let crc = 4294967295;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
function dosTimeDate(mtime) {
  const year = Math.max(1980, mtime.getFullYear());
  const month = mtime.getMonth() + 1;
  const day = mtime.getDate();
  const hours = mtime.getHours();
  const minutes = mtime.getMinutes();
  const seconds = Math.floor(mtime.getSeconds() / 2);
  const dosTime = (hours & 31) << 11 | (minutes & 63) << 5 | seconds & 31;
  const dosDate = (year - 1980 & 127) << 9 | (month & 15) << 5 | day & 31;
  return { dosTime, dosDate };
}
function collectFiles(rootDir, currentDir, out) {
  const entries = fs2.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const absPath = path3.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      collectFiles(rootDir, absPath, out);
    } else if (entry.isFile()) {
      if (isExcludedFile(entry.name)) continue;
      const stat = fs2.statSync(absPath);
      if (stat.size > 10 * 1024 * 1024) continue;
      const rel = path3.relative(rootDir, absPath).split(path3.sep).join("/");
      out.push({ absPath, relPath: `arthapaper/${rel}` });
    }
  }
}
function buildProjectSourceZip(rootDir = process.cwd()) {
  const resolvedRoot = path3.resolve(rootDir);
  const files = [];
  collectFiles(resolvedRoot, resolvedRoot, files);
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const f of files) {
    const raw = fs2.readFileSync(f.absPath);
    const stat = fs2.statSync(f.absPath);
    const { dosTime, dosDate } = dosTimeDate(stat.mtime);
    const nameBuf = Buffer.from(f.relPath, "utf8");
    const crc = crc32(raw);
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = compressed.length < raw.length;
    const data = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(67324752, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(2048, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(33639248, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(2048, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    localParts.push(localHeader, nameBuf, data);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }
  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(101010256, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return {
    buffer: Buffer.concat([...localParts, ...centralParts, eocd]),
    fileCount: files.length
  };
}

// server/bll/workspace.bll.ts
var ALLOWED_CONDITIONS = new Set(VALID_ALERT_CONDITIONS);
var ALLOWED_ROOT_DOCS = /* @__PURE__ */ new Set(["HOW_TO_RUN.md", "ARCHITECTURE.md"]);
var ALLOWED_EXPORTS = {
  ["schema" /* SCHEMA */]: { file: "mssql_schema.sql", mime: "application/sql; charset=utf-8" },
  ["exporter" /* EXPORTER */]: { file: "mssql_sync_exporter.py", mime: "text/x-python; charset=utf-8" }
};
function csvCell(val) {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}
var WorkspaceBll = class {
  async getCoachReport(userId) {
    const [cfg, stats, trades, runsCount, integ] = await Promise.all([
      tradingDal.getRiskConfig(userId),
      getTodayNetStats(userId),
      tradingDal.listTradesByUser(userId, void 0, true),
      tradingDal.countStrategyRunsByUser(userId),
      getUserIntegrationsMasked(userId, "user", false)
    ]);
    const totalTrades = trades.length;
    const ruleExits = trades.filter(
      (t) => [
        "TARGET_HIT" /* TARGET_HIT */,
        "TRAILING_SL" /* TRAILING_SL */,
        "STOP_LOSS" /* STOP_LOSS */,
        "MIS_SQUAREOFF_1515" /* MIS_SQUAREOFF_1515 */
      ].includes(String(t.exit_reason))
    ).length;
    const manualPanicExits = trades.filter((t) => String(t.exit_reason) === "MANUAL_EXIT" /* MANUAL_EXIT */).length;
    const grossAbs = trades.reduce((acc, t) => acc + Math.abs(Number(t.gross_pnl || 0)), 0);
    const chargeSum = trades.reduce((acc, t) => acc + Number(t.total_charges || 0), 0);
    const chargeDragPct = grossAbs > 0 ? Math.round(chargeSum / grossAbs * 1e3) / 10 : 0;
    let discipline = 50;
    if (totalTrades > 0) {
      const slRespect = ruleExits / totalTrades * 35;
      const feeEfficiency = chargeDragPct < 25 ? 25 : chargeDragPct < 45 ? 15 : 5;
      const expectancyPts = stats.realized_net > 0 ? 25 : stats.realized_net > -100 ? 15 : 5;
      const riskSetup = (cfg.trailing_stop_enabled ? 8 : 0) + (cfg.regime_filter_enabled ? 7 : 0);
      discipline = Math.min(100, Math.round(slRespect + feeEfficiency + expectancyPts + riskSetup));
    } else {
      discipline = (cfg.trailing_stop_enabled ? 20 : 0) + (cfg.regime_filter_enabled ? 20 : 0) + (cfg.daily_goal_lock_enabled ? 20 : 0);
    }
    const notes = [];
    if (totalTrades === 0) {
      notes.push({
        type: "tip",
        title: "Start with a Replay Practice Day",
        body: "Open Live & Replay or Daily Goal Trader, run a full session to log trades, and then check back here for automated mistake analysis and fee-drag coaching."
      });
    } else {
      if (manualPanicExits > 0) {
        notes.push({
          type: "warn",
          title: `${manualPanicExits} Manual Early Exit(s)`,
          body: "Letting your bracket Stop-Loss, Breakeven Lock, or Target play out usually outperforms emotional mid-trade exits."
        });
      } else {
        notes.push({
          type: "good",
          title: "Consistent Bracket Execution",
          body: "All closed trades exited via rule-based Target, Stop-Loss, Trailing SL, or 3:15 PM MIS square-off."
        });
      }
      if (chargeDragPct > 35) {
        notes.push({
          type: "warn",
          title: `High Fee Drag (${chargeDragPct}% of gross movement)`,
          body: "Smaller targets or overtrading magnify NSE brokerage + STT + slippage. Try requiring 3+ confirming signals or slightly larger per-trade targets."
        });
      } else {
        notes.push({
          type: "good",
          title: `Controlled Charge Drag (${chargeDragPct}%)`,
          body: "Your trade sizing and target distance leave healthy net take-home margin after statutory charges."
        });
      }
    }
    if (runsCount === 0) {
      notes.push({
        type: "tip",
        title: "Run the Strategy Arena",
        body: "Compare VWAP, ORB, EMA 9/21, and RSI individually against the Combined Confluence engine to see why multi-strategy confirmation reduces false breakouts."
      });
    }
    const checklist = [
      { id: "backtest", label: "Run at least 1 backtest or Strategy Arena comparison", done: runsCount >= 1, detail: `${runsCount} run(s) logged` },
      { id: "trades", label: "Complete 5+ paper trades with exact NSE fees", done: totalTrades >= 5, detail: `${totalTrades} / 5 trades` },
      { id: "positive", label: "Achieve positive cumulative Net P&L after fees", done: totalTrades > 0 && stats.realized_net > 0, detail: `\u20B9${stats.realized_net.toFixed(2)} net` },
      { id: "guards", label: "Enable Trailing SL, Regime Filter & Daily Goal Lock", done: cfg.trailing_stop_enabled && cfg.regime_filter_enabled && cfg.daily_goal_lock_enabled, detail: "Risk automation" },
      { id: "upstox", label: "Verify active Upstox market-data token", done: integ.has_upstox_token && !integ.upstox_token_expired, detail: integ.has_upstox_token ? integ.upstox_token_expired ? "Token expired" : "Connected" : "Not configured" },
      { id: "telegram", label: "Configure Telegram alerts & two-way commands", done: integ.has_telegram, detail: integ.has_telegram ? "Configured" : "Not configured" }
    ];
    return {
      discipline_score: discipline,
      total_trades: totalTrades,
      rule_exits: ruleExits,
      manual_panic_exits: manualPanicExits,
      charge_drag_pct: chargeDragPct,
      runs_count: runsCount,
      stats,
      notes,
      checklist,
      env_check: {
        upstox_access_token_set: integ.has_upstox_token,
        telegram_bot_token_set: integ.has_telegram,
        telegram_chat_id_set: integ.has_telegram,
        mssql_connection_string_set: Boolean(process.env.MSSQL_CONNECTION_STRING || integ.has_mssql),
        paper_trading_only: PAPER_TRADING_ONLY
      }
    };
  }
  async getPortfolioAnalytics(userId) {
    const [cfg, positions, trades, stats] = await Promise.all([
      tradingDal.getRiskConfig(userId),
      tradingDal.listPositionsByUser(userId),
      tradingDal.listTradesByUser(userId),
      getTodayNetStats(userId)
    ]);
    const visible = getVisibleCandlesMap();
    const analytics = await runPythonJson("portfolio_analytics.py", {
      leverage: cfg.leverage,
      positions,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        sector: i.sector,
        candles: visible[i.symbol] || []
      }))
    });
    const sectorMap = /* @__PURE__ */ new Map();
    for (const p of positions) {
      const sec = String(p.sector || "NSE");
      const cur = sectorMap.get(sec) || { sector: sec, open_notional: 0, open_margin: 0, open_count: 0, realized_net: 0, trades_count: 0 };
      const notional = Number(p.entry_price) * Number(p.qty);
      cur.open_notional += notional;
      cur.open_margin += notional / Math.max(1, Number(p.leverage || 1));
      cur.open_count += 1;
      sectorMap.set(sec, cur);
    }
    const stratMap = /* @__PURE__ */ new Map();
    for (const t of trades) {
      const sec = String(t.sector || "NSE");
      const cur = sectorMap.get(sec) || { sector: sec, open_notional: 0, open_margin: 0, open_count: 0, realized_net: 0, trades_count: 0 };
      cur.realized_net += Number(t.net_pnl || 0);
      cur.trades_count += 1;
      sectorMap.set(sec, cur);
      const stag = String(t.strategy_tag || "Manual");
      const st = stratMap.get(stag) || { strategy: stag, trades: 0, wins: 0, gross: 0, charges: 0, net: 0 };
      st.trades += 1;
      if (Number(t.net_pnl) > 0) st.wins += 1;
      st.gross += Number(t.gross_pnl || 0);
      st.charges += Number(t.total_charges || 0);
      st.net += Number(t.net_pnl || 0);
      stratMap.set(stag, st);
    }
    return {
      analytics,
      sectors: Array.from(sectorMap.values()).map((s) => ({
        ...s,
        open_notional: Math.round(s.open_notional * 100) / 100,
        open_margin: Math.round(s.open_margin * 100) / 100,
        realized_net: Math.round(s.realized_net * 100) / 100
      })),
      strategy_attribution: Array.from(stratMap.values()).map((st) => ({
        ...st,
        win_rate: st.trades ? Math.round(st.wins / st.trades * 1e3) / 10 : 0,
        gross: Math.round(st.gross * 100) / 100,
        charges: Math.round(st.charges * 100) / 100,
        net: Math.round(st.net * 100) / 100
      })),
      config: cfg,
      stats
    };
  }
  async listAlerts(userId) {
    return {
      alerts: await workspaceDal.listAlertsByUser(userId),
      universe: NSE_UNIVERSE.map((i) => ({ symbol: i.symbol, ltp: getLatestPrice(i.symbol) }))
    };
  }
  async createAlert(userId, symbolRaw, condRaw, threshold, noteRaw) {
    const symbol = symbolRaw.toUpperCase();
    if (!findInstrument(symbol)) return { status: 400, body: { error: `Unknown symbol: ${symbol}` } };
    const conditionType = condRaw || "PRICE_ABOVE" /* PRICE_ABOVE */;
    if (!ALLOWED_CONDITIONS.has(conditionType)) {
      return { status: 400, body: { error: "Invalid alert condition." } };
    }
    const alert = await workspaceDal.createAlert({
      userId,
      symbol,
      conditionType,
      threshold,
      note: noteRaw.slice(0, 180)
    });
    broadcast("alerts_updated", { action: "create", id: alert.id });
    return { status: 200, body: { alert } };
  }
  async updateAlert(userId, id, active, reset = false) {
    const existing = await workspaceDal.findAlert(id, userId);
    if (!existing) return null;
    const nextActive = active !== void 0 ? active : existing.active;
    const alert = await workspaceDal.updateAlert(id, userId, nextActive, reset);
    broadcast("alerts_updated", { action: "update", id });
    return { alert };
  }
  async deleteAlert(userId, id) {
    await workspaceDal.deleteAlert(id, userId);
    broadcast("alerts_updated", { action: "delete", id });
    return { ok: true };
  }
  async getReportsSummary(userId) {
    const [trades, runs, decisionsCount, alertsCount, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId),
      tradingDal.listStrategyRuns(userId, 40),
      tradingDal.countDecisionsByUser(userId),
      workspaceDal.countAlertsByUser(userId),
      tradingDal.getRiskConfig(userId)
    ]);
    const totals = trades.reduce(
      (acc, t) => ({
        gross: acc.gross + Number(t.gross_pnl || 0),
        brokerage: acc.brokerage + Number(t.brokerage || 0),
        stt: acc.stt + Number(t.stt || 0),
        exchange_txn: acc.exchange_txn + Number(t.exchange_txn || 0),
        sebi: acc.sebi + Number(t.sebi || 0),
        stamp_duty: acc.stamp_duty + Number(t.stamp_duty || 0),
        gst: acc.gst + Number(t.gst || 0),
        slippage: acc.slippage + Number(t.slippage || 0),
        total_charges: acc.total_charges + Number(t.total_charges || 0),
        net: acc.net + Number(t.net_pnl || 0)
      }),
      { gross: 0, brokerage: 0, stt: 0, exchange_txn: 0, sebi: 0, stamp_duty: 0, gst: 0, slippage: 0, total_charges: 0, net: 0 }
    );
    return {
      counts: {
        trades: trades.length,
        strategy_runs: runs.length,
        decisions: decisionsCount,
        alerts: alertsCount
      },
      totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(Number(v) * 100) / 100])),
      runs,
      config: cfg
    };
  }
  async buildCsvReport(userId, kind) {
    const filename = `arthapaper_${kind}.csv`;
    if (kind === "trades" /* TRADES */) {
      const rows = await tradingDal.listTradesByUser(userId, void 0, true);
      const headers = [
        "id",
        "symbol",
        "sector",
        "direction",
        "qty",
        "leverage",
        "mode",
        "entry_price",
        "exit_price",
        "stop_loss",
        "target_price",
        "gross_pnl",
        "brokerage",
        "stt",
        "exchange_txn",
        "sebi",
        "stamp_duty",
        "gst",
        "slippage",
        "total_charges",
        "net_pnl",
        "mfe",
        "mae",
        "exit_reason",
        "strategy_tag",
        "opened_at",
        "closed_at"
      ];
      return { filename, csv: [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n") };
    }
    if (kind === "decisions" /* DECISIONS */) {
      const rows = await tradingDal.listDecisionsByUser(userId, 2e3, true);
      const headers = ["id", "event_type", "symbol", "price", "mode", "reasoning", "created_at"];
      return { filename, csv: [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n") };
    }
    if (kind === "strategy_runs" /* STRATEGY_RUNS */) {
      const rows = await tradingDal.listStrategyRuns(userId, 500, true);
      const headers = ["id", "run_type", "symbol", "params_json", "summary_json", "created_at"];
      return { filename, csv: [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n") };
    }
    if (kind === "tax_summary" /* TAX_SUMMARY */) {
      const rows = await tradingDal.listTradesByUser(userId);
      const sum = (k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0).toFixed(2);
      const csv = [
        "component,amount_inr",
        `Gross PnL,${sum("gross_pnl")}`,
        `Brokerage,${sum("brokerage")}`,
        `STT,${sum("stt")}`,
        `NSE Exchange Turnover,${sum("exchange_txn")}`,
        `SEBI Fees,${sum("sebi")}`,
        `Stamp Duty,${sum("stamp_duty")}`,
        `GST,${sum("gst")}`,
        `Simulated Slippage,${sum("slippage")}`,
        `Total Charges,${sum("total_charges")}`,
        `Net Realized PnL,${sum("net_pnl")}`
      ].join("\n");
      return { filename, csv };
    }
    return null;
  }
  async getChallenges(userId) {
    const [trades, runs, decisions, alertsCount, stats, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId, void 0, true),
      tradingDal.listRawStrategyRuns(userId, 200),
      tradingDal.listDecisionEventSummaries(userId),
      workspaceDal.countAlertsByUser(userId),
      getTodayNetStats(userId),
      tradingDal.getRiskConfig(userId)
    ]);
    const noManualPanic = trades.length > 0 && trades.every((t) => t.exit_reason !== "MANUAL_EXIT" /* MANUAL_EXIT */);
    const shortWin = trades.some((t) => t.direction === "SHORT" /* SHORT */ && Number(t.net_pnl) > 0);
    const goalLocked = decisions.some((d) => d.eventType === "DAILY_GOAL_LOCK");
    const chopLoaded = decisions.some((d) => d.reasoning.toLowerCase().includes("choppy"));
    const optimizerRun = runs.some((r) => r.runType === "optimize");
    const lowRuinFound = runs.some((r) => {
      const s = r.summaryJson ?? {};
      return typeof s.prob_ruin === "number" && s.prob_ruin <= 5;
    });
    const userDailyGoal = Math.max(1, Number(cfg.daily_profit_goal || 100));
    const challenges = [
      {
        id: "first_net_100",
        title: `Disciplined \u20B9${userDailyGoal.toLocaleString("en-IN")} Net Goal Day`,
        tier: "Foundation",
        description: `Reach your configured \u20B9${userDailyGoal.toLocaleString("en-IN")} realized net profit target after all NSE intraday taxes and slippage with zero manual early exits.`,
        completed: stats.realized_net >= userDailyGoal && noManualPanic,
        progress: `\u20B9${stats.realized_net.toFixed(2)} / \u20B9${userDailyGoal.toFixed(2)}${noManualPanic ? " \xB7 clean exits" : ""}`,
        action_tab: "goal_trader" /* GOAL_TRADER */,
        action_label: "Open Auto Trader"
      },
      {
        id: "goal_lock_triggered",
        title: "Respect the Daily Goal Lock",
        tier: "Discipline",
        description: "Trigger the automated Daily Goal Lock at least once to prove you can stop trading while ahead.",
        completed: goalLocked,
        progress: goalLocked ? "Goal Lock achieved" : "Awaiting lock trigger",
        action_tab: "risk" /* RISK */,
        action_label: "Check Risk Rules"
      },
      {
        id: "beat_chop",
        title: "Navigate a Choppy Sideways Day",
        tier: "Regime Control",
        description: "Load the Choppy Sideways Day replay snapshot to observe how the ADX regime filter protects breakouts.",
        completed: chopLoaded,
        progress: chopLoaded ? "Choppy session tested" : "Load Choppy replay",
        action_tab: "terminal" /* TERMINAL */,
        action_label: "Open Replay"
      },
      {
        id: "short_mastery",
        title: "Profitable Intraday Short",
        tier: "Execution",
        description: "Execute and close a profitable SHORT paper trade using exact NSE sell-first charges.",
        completed: shortWin,
        progress: shortWin ? "Short trade mastered" : "0 profitable shorts",
        action_tab: "terminal" /* TERMINAL */,
        action_label: "Trade Bear Setup"
      },
      {
        id: "alert_sentinel",
        title: "Automate Market Surveillance",
        tier: "Operations",
        description: "Create at least one persistent Price or VWAP Crossover alert routed to Telegram & decision log.",
        completed: alertsCount >= 1,
        progress: `${alertsCount} alert(s) configured`,
        action_tab: "alerts" /* ALERTS */,
        action_label: "Create Alert"
      },
      {
        id: "mc_survivor",
        title: "Monte Carlo Survivor (<5% Ruin)",
        tier: "Quant Lab",
        description: "Run the Python Parameter Optimizer & Monte Carlo stress test and confirm a strategy with \u22645% ruin probability.",
        completed: optimizerRun && lowRuinFound,
        progress: optimizerRun ? lowRuinFound ? "Low-ruin set verified" : "High ruin \u2014 tune params" : "Run Optimizer",
        action_tab: "strategy_lab" /* STRATEGY_LAB */,
        action_label: "Open Strategy Lab"
      }
    ];
    const completedCount = challenges.filter((c) => c.completed).length;
    return {
      completed_count: completedCount,
      total_count: challenges.length,
      completion_pct: Math.round(completedCount / challenges.length * 100),
      challenges
    };
  }
  getSourceArchive() {
    return buildProjectSourceZip(process.cwd());
  }
  getDocumentationFile(docName) {
    if (!ALLOWED_ROOT_DOCS.has(docName)) return null;
    const rootDir = path4.resolve(process.cwd());
    const fullPath = path4.resolve(rootDir, docName);
    if (!fullPath.startsWith(rootDir + path4.sep) || !fs3.existsSync(fullPath)) return null;
    return { content: fs3.readFileSync(fullPath, "utf8") };
  }
  getPythonExportFile(kind) {
    const entry = ALLOWED_EXPORTS[kind];
    if (!entry) return null;
    const baseDir = path4.resolve(process.cwd(), "python");
    const fullPath = path4.resolve(baseDir, entry.file);
    if (!fullPath.startsWith(baseDir + path4.sep) || !fs3.existsSync(fullPath)) return null;
    return { filename: entry.file, mime: entry.mime, content: fs3.readFileSync(fullPath, "utf8") };
  }
  async listWatchlists(userId) {
    const rows = await workspaceDal.listWatchlists(userId);
    return {
      watchlists: rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description || "",
        symbols: Array.isArray(r.symbolsJson) ? r.symbolsJson : [],
        created_at: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
        updated_at: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt)
      }))
    };
  }
  async createWatchlist(userId, nameRaw, descRaw, symbolsRaw) {
    const name = nameRaw.trim().slice(0, 60);
    if (!name) return null;
    const description = descRaw.trim().slice(0, 160);
    const symbols = Array.from(
      new Set(symbolsRaw.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s))))
    );
    const inserted = await workspaceDal.createWatchlist(userId, name, description, symbols);
    return {
      id: inserted.id,
      name: inserted.name,
      description: inserted.description,
      symbols: inserted.symbolsJson,
      created_at: inserted.createdAt.toISOString(),
      updated_at: inserted.updatedAt.toISOString()
    };
  }
  async updateWatchlist(userId, id, b) {
    const existing = await workspaceDal.findWatchlist(id, userId);
    if (!existing) return null;
    const name = String(b.name ?? existing.name).trim().slice(0, 60);
    const description = String(b.description ?? existing.description).trim().slice(0, 160);
    const symbols = Array.isArray(b.symbols) ? Array.from(new Set(b.symbols.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s))))) : existing.symbolsJson;
    const now = await workspaceDal.updateWatchlist(id, userId, name, description, symbols);
    return { id, name, description, symbols, updated_at: now.toISOString() };
  }
  async deleteWatchlist(userId, id) {
    await workspaceDal.deleteWatchlist(id, userId);
    return { ok: true };
  }
  async runScreener(userId) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    return runPythonJson("intraday_scanner.py", {
      strategy_weights: cfg.strategy_weights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || []
      }))
    });
  }
  async listPlaybookNotes(userId) {
    return { notes: await workspaceDal.listPlaybookNotes(userId) };
  }
  async createPlaybookNote(userId, b) {
    const title = String(b.title || "").trim().slice(0, 120);
    const category = String(b.category || "Setup").trim().slice(0, 30);
    const symbol = String(b.symbol || "").trim().toUpperCase().slice(0, 20);
    const content = String(b.content || "").trim().slice(0, 4e3);
    if (!title || !content) return null;
    return workspaceDal.createPlaybookNote(userId, title, category, symbol, content);
  }
  async updatePlaybookNote(userId, id, b) {
    const existing = await workspaceDal.findPlaybookNote(id, userId);
    if (!existing) return null;
    const title = String(b.title ?? existing.title).trim().slice(0, 120);
    const category = String(b.category ?? existing.category).trim().slice(0, 30);
    const symbol = String(b.symbol ?? existing.symbol).trim().toUpperCase().slice(0, 20);
    const content = String(b.content ?? existing.content).trim().slice(0, 4e3);
    return workspaceDal.updatePlaybookNote(id, userId, title, category, symbol, content);
  }
  async deletePlaybookNote(userId, id) {
    await workspaceDal.deletePlaybookNote(id, userId);
    return { ok: true };
  }
  async listRoutines(userId) {
    return { routines: await workspaceDal.listRoutines(userId) };
  }
  async createRoutine(userId, b) {
    const phase = String(b.phase || "Pre-Market").trim().slice(0, 30);
    const title = String(b.title || "").trim().slice(0, 120);
    const detail = String(b.detail || "").trim().slice(0, 300);
    if (!title) return null;
    return workspaceDal.createRoutine(userId, phase, title, detail);
  }
  async updateRoutine(userId, id, completed) {
    return workspaceDal.updateRoutineCompleted(id, userId, completed);
  }
  async deleteRoutine(userId, id) {
    await workspaceDal.deleteRoutine(id, userId);
    return { ok: true };
  }
  async resetRoutines(userId) {
    return { routines: await workspaceDal.resetRoutines(userId) };
  }
};
var workspaceBll = new WorkspaceBll();

// server/controllers/workspace.controller.ts
var WorkspaceController = class {
  async coach(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.getCoachReport(uid));
  }
  async portfolio(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.getPortfolioAnalytics(uid));
  }
  async listAlerts(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.listAlerts(uid));
  }
  async createAlert(req, res) {
    const uid = req.authUser.id;
    const out = await workspaceBll.createAlert(
      uid,
      String(req.body?.symbol || ""),
      String(req.body?.condition_type || "PRICE_ABOVE"),
      Number(req.body?.threshold ?? 0),
      String(req.body?.note || "")
    );
    res.status(out.status).json(out.body);
  }
  async updateAlert(req, res) {
    const uid = req.authUser.id;
    const out = await workspaceBll.updateAlert(
      uid,
      Number(req.params.id),
      req.body?.active !== void 0 ? Boolean(req.body.active) : void 0,
      Boolean(req.body?.reset)
    );
    if (!out) {
      res.status(404).json({ error: "Alert not found" });
      return;
    }
    res.json(out);
  }
  async deleteAlert(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.deleteAlert(uid, Number(req.params.id)));
  }
  async reportsSummary(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.getReportsSummary(uid));
  }
  async reportsCsv(req, res) {
    const uid = req.authUser.id;
    const result = await workspaceBll.buildCsvReport(uid, String(req.params.kind));
    if (!result) {
      res.status(404).json({ error: "Unknown CSV report kind" });
      return;
    }
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
    res.send(result.csv);
  }
  async challenges(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.getChallenges(uid));
  }
  exportSourceZip(_req, res) {
    const { buffer, fileCount } = workspaceBll.getSourceArchive();
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="arthapaper-source.zip"');
    res.setHeader("X-Archive-Files", String(fileCount));
    res.send(buffer);
  }
  exportDoc(req, res) {
    const docName = String(req.params.docName || "");
    const doc = workspaceBll.getDocumentationFile(docName);
    if (!doc) {
      res.status(404).json({ error: "Unknown documentation file." });
      return;
    }
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${docName}"`);
    }
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.send(doc.content);
  }
  exportPythonArtifact(req, res) {
    const artifact = workspaceBll.getPythonExportFile(String(req.params.kind));
    if (!artifact) {
      res.status(404).json({ error: "Unknown export file" });
      return;
    }
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${artifact.filename}"`);
    }
    res.setHeader("Content-Type", artifact.mime);
    res.send(artifact.content);
  }
  async listWatchlists(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.listWatchlists(uid));
  }
  async createWatchlist(req, res) {
    const uid = req.authUser.id;
    const created = await workspaceBll.createWatchlist(
      uid,
      String(req.body?.name || ""),
      String(req.body?.description || ""),
      Array.isArray(req.body?.symbols) ? req.body.symbols : []
    );
    if (!created) {
      res.status(400).json({ error: "Watchlist name is required." });
      return;
    }
    res.json(created);
  }
  async updateWatchlist(req, res) {
    const uid = req.authUser.id;
    const updated = await workspaceBll.updateWatchlist(uid, Number(req.params.id), req.body || {});
    if (!updated) {
      res.status(404).json({ error: "Watchlist not found." });
      return;
    }
    res.json(updated);
  }
  async deleteWatchlist(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.deleteWatchlist(uid, Number(req.params.id)));
  }
  async screener(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.runScreener(uid));
  }
  async listPlaybook(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.listPlaybookNotes(uid));
  }
  async createPlaybook(req, res) {
    const uid = req.authUser.id;
    const created = await workspaceBll.createPlaybookNote(uid, req.body || {});
    if (!created) {
      res.status(400).json({ error: "Title and note content are required." });
      return;
    }
    res.json(created);
  }
  async updatePlaybook(req, res) {
    const uid = req.authUser.id;
    const updated = await workspaceBll.updatePlaybookNote(uid, Number(req.params.id), req.body || {});
    if (!updated) {
      res.status(404).json({ error: "Note not found." });
      return;
    }
    res.json(updated);
  }
  async deletePlaybook(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.deletePlaybookNote(uid, Number(req.params.id)));
  }
  async listRoutines(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.listRoutines(uid));
  }
  async createRoutine(req, res) {
    const uid = req.authUser.id;
    const created = await workspaceBll.createRoutine(uid, req.body || {});
    if (!created) {
      res.status(400).json({ error: "Checklist title is required." });
      return;
    }
    res.json(created);
  }
  async updateRoutine(req, res) {
    const uid = req.authUser.id;
    const updated = await workspaceBll.updateRoutine(uid, Number(req.params.id), Boolean(req.body?.completed));
    if (!updated) {
      res.status(404).json({ error: "Routine item not found." });
      return;
    }
    res.json(updated);
  }
  async deleteRoutine(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.deleteRoutine(uid, Number(req.params.id)));
  }
  async resetRoutines(req, res) {
    const uid = req.authUser.id;
    res.json(await workspaceBll.resetRoutines(uid));
  }
};
var workspaceController = new WorkspaceController();

// server/bll/integrations.bll.ts
var IntegrationsBll = class {
  async authorizeWsV3() {
    return authorizeUpstoxWsFeedV3();
  }
  async getUpstoxStatusForUser(u) {
    const integ = await getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked);
    return {
      paper_trading_only: true,
      has_token: integ.has_upstox_token,
      token_masked: integ.upstox_token_masked,
      has_api_key: integ.has_upstox_api_key,
      has_api_secret: integ.has_upstox_api_secret,
      redirect_uri: integ.upstox_redirect_uri,
      notifier_webhook_url: "/api/upstox/notifier",
      user_id: integ.upstox_user_id,
      token_exp: integ.upstox_token_exp,
      token_expired: integ.upstox_token_expired,
      remaining_minutes: 0,
      last_status: integ.has_upstox_token ? "saved_encrypted" : "not_configured",
      last_checked: integ.updated_at
    };
  }
  async updateUpstoxConfig(payload) {
    return updateUpstoxRuntimeConfig(payload);
  }
  async verifyUpstoxToken() {
    return verifyUpstoxTokenHealth();
  }
  async getUpstoxOAuthUrl(redirectUri) {
    return createOAuthLoginUrl(redirectUri);
  }
  async exchangeUpstoxCode(u, code, state, redirectUri) {
    if (!code) throw new Error("Authorization code is required.");
    const status = await exchangeUpstoxAuthCode(code, state, redirectUri);
    const tok = getUpstoxRuntimeAccessToken();
    if (tok) {
      await saveUserIntegrations(u.id, u.role, u.replay_unlocked, {
        upstox_access_token: tok,
        upstox_redirect_uri: redirectUri
      });
    }
    await tradingDal.insertDecision("UPSTOX_TOKEN", "", null, "Generated fresh Upstox access token via OAuth v2 code exchange.", "live" /* LIVE */, u.id);
    return status;
  }
  async handleUpstoxCallback(code, state) {
    await exchangeUpstoxAuthCode(code, state);
    await tradingDal.insertDecision(
      "UPSTOX_TOKEN",
      "",
      null,
      "Completed Upstox OAuth v2 redirect callback and stored fresh token in server memory.",
      "live" /* LIVE */
    );
  }
  async requestUpstoxV3Token(userId) {
    const result = await requestUpstoxAccessTokenV3();
    await tradingDal.insertDecision(
      "UPSTOX_V3_REQ",
      "",
      null,
      "Sent Upstox v3 Access Token approval request to user mobile/WhatsApp.",
      "live" /* LIVE */,
      userId
    );
    return result;
  }
  async handleUpstoxNotifierWebhook(body) {
    const accepted = await acceptNotifierWebhookToken(body);
    if (accepted) {
      await tradingDal.insertDecision("UPSTOX_TOKEN", "", null, "Received fresh Upstox access token via v3 Notifier Webhook.", "live" /* LIVE */);
      void sendTelegramAlert("Upstox daily access token refreshed automatically via v3 Notifier Webhook.", "TOKEN_REFRESH");
      broadcast("upstox_updated", await getUpstoxStatus());
    }
    return { status: "success", accepted };
  }
  async syncLiveUpstoxMarket(userId, windowInput) {
    return refreshLiveUpstoxMarketData(userId, windowInput);
  }
  async getTradingDays(windowInput) {
    const { window, calendar_source } = await fetchUpstoxTradingDates(windowInput);
    const cal = getUpstoxCalendarInfo();
    return {
      ...window,
      calendar_source,
      holidays_synced: cal.synced,
      holidays_synced_at: cal.synced_at
    };
  }
  async getTelegramStatusForUser(u) {
    const [integ, rt] = await Promise.all([
      getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked),
      getTelegramStatus()
    ]);
    return {
      configured: integ.has_telegram,
      has_bot_token: integ.has_telegram,
      bot_token_masked: integ.telegram_bot_token_masked,
      chat_id_masked: integ.telegram_chat_id_masked,
      polling_active: integ.has_telegram && rt.polling_active,
      last_update_id: integ.has_telegram ? rt.last_update_id : 0,
      logs: integ.has_telegram ? rt.logs : []
    };
  }
  async updateTelegram(botToken, chatId) {
    return updateTelegramConfig(botToken, chatId);
  }
  async sendTelegramTest(userId) {
    const [stats, cfg] = await Promise.all([getTodayNetStats(userId), tradingDal.getRiskConfig(userId)]);
    const msg = `ArthaPaper Connected \xB7 PAPER_TRADING_ONLY=true \xB7 Goal: \u20B9${cfg.daily_profit_goal} \xB7 Today Net: \u20B9${stats.realized_net.toFixed(2)}`;
    return sendTelegramAlert(msg, "TEST_PING");
  }
  async setTelegramPolling(enable) {
    return enable ? startTelegramPolling() : stopTelegramPolling();
  }
  async simulateTelegramCommand(commandText) {
    return testSimulateTelegramCommand(commandText);
  }
};
var integrationsBll = new IntegrationsBll();

// server/controllers/integrations.controller.ts
var IntegrationsController = class {
  async authorizeUpstoxWs(_req, res) {
    res.json(await integrationsBll.authorizeWsV3());
  }
  async upstoxStatus(req, res) {
    const u = req.authUser;
    res.json(await integrationsBll.getUpstoxStatusForUser(u));
  }
  async upstoxConfig(req, res) {
    res.json(
      await integrationsBll.updateUpstoxConfig({
        access_token: req.body?.access_token,
        api_key: req.body?.api_key,
        api_secret: req.body?.api_secret,
        redirect_uri: req.body?.redirect_uri
      })
    );
  }
  async verifyUpstox(_req, res) {
    res.json(await integrationsBll.verifyUpstoxToken());
  }
  async upstoxOAuthUrl(req, res) {
    res.json(await integrationsBll.getUpstoxOAuthUrl(req.body?.redirect_uri));
  }
  async exchangeUpstoxCode(req, res) {
    const u = req.authUser;
    res.json(
      await integrationsBll.exchangeUpstoxCode(
        u,
        String(req.body?.code || ""),
        req.body?.state,
        req.body?.redirect_uri
      )
    );
  }
  upstoxCallback(req, res) {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    if (!code) {
      res.status(400).send("Missing Upstox authorization code. Return to ArthaPaper Integrations.");
      return;
    }
    integrationsBll.handleUpstoxCallback(code, state).then(() => {
      res.send("Upstox token generated successfully and stored in ArthaPaper server memory. You may close this tab.");
    }).catch((err) => {
      res.status(400).send(`Token exchange failed: ${err.message}`);
    });
  }
  async requestUpstoxTokenV3(req, res) {
    const uid = req.authUser.id;
    res.json(await integrationsBll.requestUpstoxV3Token(uid));
  }
  async upstoxNotifierWebhook(req, res) {
    res.json(await integrationsBll.handleUpstoxNotifierWebhook(req.body || {}));
  }
  async syncUpstoxMarket(req, res) {
    const uid = req.authUser.id;
    const windowInput = {
      market_days: req.body?.market_days,
      start_date: req.body?.start_date,
      end_date: req.body?.end_date
    };
    res.json(await integrationsBll.syncLiveUpstoxMarket(uid, windowInput));
  }
  async upstoxTradingDays(req, res) {
    res.json(
      await integrationsBll.getTradingDays({
        market_days: req.query?.days,
        start_date: req.query?.from,
        end_date: req.query?.to
      })
    );
  }
  async telegramStatus(req, res) {
    const u = req.authUser;
    res.json(await integrationsBll.getTelegramStatusForUser(u));
  }
  async telegramConfig(req, res) {
    res.json(await integrationsBll.updateTelegram(req.body?.bot_token, req.body?.chat_id));
  }
  async telegramTest(req, res) {
    const uid = req.authUser.id;
    res.json(await integrationsBll.sendTelegramTest(uid));
  }
  async telegramPolling(req, res) {
    res.json(await integrationsBll.setTelegramPolling(Boolean(req.body?.enable)));
  }
  async telegramSimulate(req, res) {
    res.json(await integrationsBll.simulateTelegramCommand(String(req.body?.command || "/status")));
  }
};
var integrationsController = new IntegrationsController();

// server/routes/api.routes.ts
var PUBLIC_API_ROUTES = /* @__PURE__ */ new Set([
  "GET:/api/health",
  "GET:/api/auth/status",
  "POST:/api/auth/register",
  "POST:/api/auth/login",
  "GET:/api/upstox/callback",
  "POST:/api/upstox/notifier"
]);
function createApiRouter() {
  const router = Router();
  router.get("/health", (req, res) => systemController.health(req, res));
  router.get("/auth/status", asyncRoute((req, res) => authController.status(req, res)));
  router.post("/auth/register", (req, res) => void authController.register(req, res));
  router.post("/auth/login", (req, res) => void authController.login(req, res));
  router.get("/upstox/callback", (req, res) => integrationsController.upstoxCallback(req, res));
  router.post("/upstox/notifier", asyncRoute((req, res) => integrationsController.upstoxNotifierWebhook(req, res)));
  router.use((req, res, next) => {
    const key = `${req.method.toUpperCase()}:/api${req.path === "/" ? "" : req.path}`;
    if (PUBLIC_API_ROUTES.has(key)) {
      next();
      return;
    }
    requireJwt(req, res, next);
  });
  router.get("/auth/me", asyncRoute((req, res) => authController.me(req, res)));
  router.post("/auth/logout", asyncRoute((req, res) => authController.logout(req, res)));
  router.post("/auth/unlock-replay", asyncRoute((req, res) => authController.unlockReplay(req, res)));
  router.get("/auth/users", requireOwner, asyncRoute((req, res) => authController.listUsers(req, res)));
  router.get("/user/integrations", asyncRoute((req, res) => authController.getIntegrations(req, res)));
  router.put("/user/integrations", asyncRoute((req, res) => authController.updateIntegrations(req, res)));
  router.delete("/user/integrations", asyncRoute((req, res) => authController.deleteAllIntegrations(req, res)));
  router.delete("/user/integrations/:kind", asyncRoute((req, res) => authController.deleteIntegration(req, res)));
  router.get("/system/defaults", asyncRoute((req, res) => systemController.defaults(req, res)));
  router.get("/stream", (req, res) => systemController.stream(req, res));
  router.get("/overview", asyncRoute((req, res) => systemController.overview(req, res)));
  router.get("/candles/:symbol", (req, res) => strategyController.candles(req, res));
  router.get("/scanner", asyncRoute((req, res) => strategyController.scanner(req, res)));
  router.post("/goal-plan", asyncRoute((req, res) => strategyController.goalPlan(req, res)));
  router.post("/goal-plan/activate", asyncRoute((req, res) => strategyController.activateGoalPlan(req, res)));
  router.post("/strategy/backtest", asyncRoute((req, res) => strategyController.backtest(req, res)));
  router.post("/strategy/optimize", asyncRoute((req, res) => strategyController.optimize(req, res)));
  router.get("/strategy/runs", asyncRoute((req, res) => strategyController.listRuns(req, res)));
  router.get("/strategy/scripts", (req, res) => strategyController.listScripts(req, res));
  router.get("/strategy/custom", asyncRoute((req, res) => strategyController.listCustom(req, res)));
  router.post("/strategy/custom/preview", asyncRoute((req, res) => strategyController.previewCustom(req, res)));
  router.post("/strategy/custom", asyncRoute((req, res) => strategyController.createCustom(req, res)));
  router.put("/strategy/custom/:id", asyncRoute((req, res) => strategyController.updateCustom(req, res)));
  router.delete("/strategy/custom/:id", asyncRoute((req, res) => strategyController.deleteCustom(req, res)));
  router.post("/strategy/custom/:id/run", asyncRoute((req, res) => strategyController.runCustom(req, res)));
  router.post("/strategy/arena", asyncRoute((req, res) => strategyController.arena(req, res)));
  router.post("/paper/order", (req, res) => void tradingController.placeOrder(req, res));
  router.patch("/paper/positions/:id", asyncRoute((req, res) => tradingController.updatePosition(req, res)));
  router.post("/paper/positions/:id/close", (req, res) => void tradingController.closePosition(req, res));
  router.post("/paper/squareoff-all", asyncRoute((req, res) => tradingController.squareOffAll(req, res)));
  router.get("/journal", asyncRoute((req, res) => tradingController.journal(req, res)));
  router.get("/analytics/strategy-stock", asyncRoute((req, res) => tradingController.strategyStockAttribution(req, res)));
  router.post("/fees/calculate", (req, res) => tradingController.calculateFees(req, res));
  router.get("/replay", (req, res) => tradingController.replayStatus(req, res));
  router.post("/replay/load", asyncRoute((req, res) => tradingController.loadReplay(req, res)));
  router.post("/replay/step", asyncRoute((req, res) => tradingController.stepReplay(req, res)));
  router.post("/replay/play", (req, res) => tradingController.playReplay(req, res));
  router.post("/replay/pause", (req, res) => tradingController.pauseReplay(req, res));
  router.post("/replay/speed", (req, res) => tradingController.speedReplay(req, res));
  router.get("/risk", asyncRoute((req, res) => tradingController.getRisk(req, res)));
  router.put("/risk", asyncRoute((req, res) => tradingController.updateRisk(req, res)));
  router.get("/live-feed/status", (req, res) => tradingController.liveFeedStatus(req, res));
  router.post("/live-feed/start", asyncRoute((req, res) => tradingController.startLiveFeed(req, res)));
  router.post("/live-feed/stop", (req, res) => tradingController.stopLiveFeed(req, res));
  router.post("/auto-trader/start", asyncRoute((req, res) => tradingController.startAutoTrader(req, res)));
  router.post("/auto-trader/stop", asyncRoute((req, res) => tradingController.stopAutoTrader(req, res)));
  router.get("/top-picks", asyncRoute((req, res) => tradingController.topPicks(req, res)));
  router.get("/coach", asyncRoute((req, res) => workspaceController.coach(req, res)));
  router.get("/portfolio", asyncRoute((req, res) => workspaceController.portfolio(req, res)));
  router.get("/alerts", asyncRoute((req, res) => workspaceController.listAlerts(req, res)));
  router.post("/alerts", asyncRoute((req, res) => workspaceController.createAlert(req, res)));
  router.patch("/alerts/:id", asyncRoute((req, res) => workspaceController.updateAlert(req, res)));
  router.delete("/alerts/:id", asyncRoute((req, res) => workspaceController.deleteAlert(req, res)));
  router.get("/reports/summary", asyncRoute((req, res) => workspaceController.reportsSummary(req, res)));
  router.get("/reports/csv/:kind", asyncRoute((req, res) => workspaceController.reportsCsv(req, res)));
  router.get("/challenges", asyncRoute((req, res) => workspaceController.challenges(req, res)));
  router.get("/exports/source-zip", (req, res) => workspaceController.exportSourceZip(req, res));
  router.get("/exports/doc/:docName", (req, res) => workspaceController.exportDoc(req, res));
  router.get("/exports/:kind", (req, res) => workspaceController.exportPythonArtifact(req, res));
  router.get("/watchlists", asyncRoute((req, res) => workspaceController.listWatchlists(req, res)));
  router.post("/watchlists", asyncRoute((req, res) => workspaceController.createWatchlist(req, res)));
  router.put("/watchlists/:id", asyncRoute((req, res) => workspaceController.updateWatchlist(req, res)));
  router.delete("/watchlists/:id", asyncRoute((req, res) => workspaceController.deleteWatchlist(req, res)));
  router.get("/watchlists/screener", asyncRoute((req, res) => workspaceController.screener(req, res)));
  router.get("/playbook", asyncRoute((req, res) => workspaceController.listPlaybook(req, res)));
  router.post("/playbook", asyncRoute((req, res) => workspaceController.createPlaybook(req, res)));
  router.put("/playbook/:id", asyncRoute((req, res) => workspaceController.updatePlaybook(req, res)));
  router.delete("/playbook/:id", asyncRoute((req, res) => workspaceController.deletePlaybook(req, res)));
  router.get("/routines", asyncRoute((req, res) => workspaceController.listRoutines(req, res)));
  router.post("/routines", asyncRoute((req, res) => workspaceController.createRoutine(req, res)));
  router.patch("/routines/:id", asyncRoute((req, res) => workspaceController.updateRoutine(req, res)));
  router.delete("/routines/:id", asyncRoute((req, res) => workspaceController.deleteRoutine(req, res)));
  router.post("/routines/reset", asyncRoute((req, res) => workspaceController.resetRoutines(req, res)));
  router.get("/upstox/ws-authorize", asyncRoute((req, res) => integrationsController.authorizeUpstoxWs(req, res)));
  router.get("/upstox/status", asyncRoute((req, res) => integrationsController.upstoxStatus(req, res)));
  router.post("/upstox/config", asyncRoute((req, res) => integrationsController.upstoxConfig(req, res)));
  router.post("/upstox/verify", asyncRoute((req, res) => integrationsController.verifyUpstox(req, res)));
  router.post("/upstox/oauth-url", asyncRoute((req, res) => integrationsController.upstoxOAuthUrl(req, res)));
  router.post("/upstox/exchange-code", asyncRoute((req, res) => integrationsController.exchangeUpstoxCode(req, res)));
  router.post("/upstox/request-token-v3", asyncRoute((req, res) => integrationsController.requestUpstoxTokenV3(req, res)));
  router.post("/upstox/sync-market", asyncRoute((req, res) => integrationsController.syncUpstoxMarket(req, res)));
  router.get("/upstox/trading-days", asyncRoute((req, res) => integrationsController.upstoxTradingDays(req, res)));
  router.get("/telegram/status", asyncRoute((req, res) => integrationsController.telegramStatus(req, res)));
  router.post("/telegram/config", asyncRoute((req, res) => integrationsController.telegramConfig(req, res)));
  router.post("/telegram/test", asyncRoute((req, res) => integrationsController.telegramTest(req, res)));
  router.post("/telegram/polling", asyncRoute((req, res) => integrationsController.telegramPolling(req, res)));
  router.post("/telegram/simulate-cmd", asyncRoute((req, res) => integrationsController.telegramSimulate(req, res)));
  return router;
}

// server.ts
setTelegramCommandHandler(handleTelegramCommand);
var app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use("/api", createApiRouter());
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});
async function bootstrap() {
  const PORT = Number(process.env.PORT || 3e3);
  const isProd = process.env.NODE_ENV === "production";
  initDatabase().catch((err) => console.error("Deferred MSSQL initialization warning:", err));
  refreshReplayCalendarWindow().catch(() => {
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path5.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path5.resolve(distDir, "index.html"));
    });
  }
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`arthapaper-msssql server listening on http://localhost:${PORT} (Microsoft SQL Server \xB7 PAPER_TRADING_ONLY=true)`);
  });
  const gracefulClose = () => {
    stopReplay();
    stopLiveFeed();
    stopTelegramPolling();
    server.close(() => {
      process.exit(0);
    });
  };
  process.once("SIGTERM", gracefulClose);
  process.once("SIGINT", gracefulClose);
}
bootstrap().catch((err) => {
  console.error("Failed to start ArthaPaper server:", err);
  process.exit(1);
});
