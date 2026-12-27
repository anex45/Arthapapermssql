import { getTableColumns, isTable } from 'drizzle-orm';
import * as schema from './schema.ts';

interface ColumnMeta {
  sqlName: string;
  jsName: string;
  isJson: boolean;
  isBool: boolean;
  isDate: boolean;
  isBigInt: boolean;
  isPrimary: boolean;
  isUnique: boolean;
  hasDefault: boolean;
  defaultVal: unknown;
}

interface TableMeta {
  sqlName: string;
  bySqlName: Map<string, ColumnMeta>;
  byJsName: Map<string, ColumnMeta>;
  primaryCols: ColumnMeta[];
  uniqueCols: ColumnMeta[];
}

// Build strict allowlist of tables and columns from schema.ts (prevents dynamic identifier injection)
const TABLE_REGISTRY = new Map<string, TableMeta>();
for (const value of Object.values(schema)) {
  if (!isTable(value)) continue;
  const sqlTableName = (value as unknown as Record<symbol, string>)[Symbol.for('drizzle:Name')];
  if (!sqlTableName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(sqlTableName)) continue;
  const cols = getTableColumns(value);
  const bySqlName = new Map<string, ColumnMeta>();
  const byJsName = new Map<string, ColumnMeta>();
  const primaryCols: ColumnMeta[] = [];
  const uniqueCols: ColumnMeta[] = [];
  for (const [jsName, col] of Object.entries(cols)) {
    const colRec = col as unknown as {
      name: string;
      columnType?: string;
      dataType?: string;
      primary?: boolean;
      isUnique?: boolean;
      hasDefault?: boolean;
      default?: unknown;
    };
    const sqlName = colRec.name;
    if (!sqlName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(sqlName)) continue;
    const meta: ColumnMeta = {
      sqlName,
      jsName,
      isJson: colRec.columnType === 'PgJsonb' || colRec.dataType === 'json',
      isBool: colRec.columnType === 'PgBoolean' || colRec.dataType === 'boolean',
      isDate: colRec.columnType === 'PgTimestamp' || colRec.dataType === 'date',
      isBigInt: colRec.columnType === 'PgBigInt53' || colRec.columnType === 'PgBigInt64',
      isPrimary: Boolean(colRec.primary),
      isUnique: Boolean(colRec.isUnique),
      hasDefault: Boolean(colRec.hasDefault),
      defaultVal: colRec.default,
    };
    bySqlName.set(sqlName, meta);
    byJsName.set(jsName, meta);
    if (meta.isPrimary) primaryCols.push(meta);
    if (meta.isUnique) uniqueCols.push(meta);
  }
  TABLE_REGISTRY.set(sqlTableName, { sqlName: sqlTableName, bySqlName, byJsName, primaryCols, uniqueCols });
}

function getTableName(target: unknown): string {
  if (typeof target === 'string') return target;
  if (target && typeof target === 'object') {
    const rec = target as Record<symbol, unknown>;
    const name = rec[Symbol.for('drizzle:Name')];
    if (typeof name === 'string') return name;
  }
  return '';
}

function assertTableMeta(target: unknown): TableMeta {
  const name = getTableName(target);
  const meta = TABLE_REGISTRY.get(name);
  if (!meta) {
    throw new Error(`Unknown database table: ${name || '(empty)'}`);
  }
  return meta;
}

function assertSqlCol(table: TableMeta, colName: string): ColumnMeta {
  const meta = table.bySqlName.get(colName) || table.byJsName.get(colName);
  if (!meta) {
    throw new Error(`Unknown column "${colName}" on table "${table.sqlName}"`);
  }
  return meta;
}

function quoteId(ident: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident)) {
    throw new Error(`Invalid SQL identifier: ${ident}`);
  }
  return `[${ident}]`;
}

// Parse ADO.NET connection string or mssql:// URL into a node-mssql config object
function parseMssqlConfig(connStr: string): Record<string, unknown> | string {
  const trimmed = connStr.trim();
  if (/^mssql:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const kv = new Map<string, string>();
  for (const part of trimmed.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (key) kv.set(key, val);
  }

  let serverRaw = kv.get('server') || kv.get('data source') || kv.get('address') || kv.get('addr') || '';
  serverRaw = serverRaw.replace(/^tcp:/i, '');
  let server = serverRaw;
  let port: number | undefined;
  let instanceName: string | undefined;

  if (serverRaw.includes(',')) {
    const [hostPart, portPart] = serverRaw.split(',');
    server = hostPart.trim();
    const parsed = Number(portPart?.trim());
    if (Number.isFinite(parsed) && parsed > 0) port = parsed;
  } else if (serverRaw.includes('\\')) {
    const [hostPart, instPart] = serverRaw.split('\\');
    server = hostPart.trim() || 'localhost';
    instanceName = instPart?.trim() || undefined;
  }

  const database = kv.get('database') || kv.get('initial catalog') || '';
  const user = kv.get('user id') || kv.get('uid') || kv.get('user') || '';
  const password = kv.get('password') || kv.get('pwd') || '';
  const encryptRaw = (kv.get('encrypt') || '').toLowerCase();
  const trustRaw = (kv.get('trustservercertificate') || '').toLowerCase();

  const encrypt = encryptRaw === 'false' || encryptRaw === 'no' ? false : true;
  const trustServerCertificate = trustRaw === 'true' || trustRaw === 'yes';

  const options: Record<string, unknown> = {
    encrypt,
    trustServerCertificate,
  };
  if (trustServerCertificate) {
    options['rejectUnauthorized'] = false;
  }
  if (instanceName) {
    options['instanceName'] = instanceName;
  }

  const cfg: Record<string, unknown> = {
    server: server || 'localhost',
    database,
    options,
    connectionTimeout: 5000,
    requestTimeout: 10000,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 15000,
    },
  };
  if (port !== undefined) cfg['port'] = port;
  if (user) cfg['user'] = user;
  if (password) cfg['password'] = password;
  return cfg;
}

const MSSQL_TABLE_DDL: string[] = [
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
  )`,
];

let mssqlPool: any = null;
let mssqlConnected = false;
let mssqlInitPromise: Promise<boolean> | null = null;

function isPlaceholderConn(conn?: string): boolean {
  if (!conn) return true;
  const lower = conn.toLowerCase();
  return (
    lower.includes('your-project') ||
    lower.includes('your_password') ||
    lower.includes('yourserver.database.windows.net') ||
    lower.includes('placeholder')
  );
}

const rawMssqlConnStr = (process.env['MSSQL_CONNECTION_STRING'] || '').trim();
const hasMssqlConfig = !isPlaceholderConn(rawMssqlConnStr);

export function isMssqlConnected(): boolean {
  return mssqlConnected && mssqlPool !== null;
}

export async function ensureMssqlReady(): Promise<boolean> {
  if (!hasMssqlConfig) return false;
  if (mssqlConnected && mssqlPool) return true;
  if (mssqlInitPromise) return mssqlInitPromise;

  mssqlInitPromise = (async () => {
    try {
      const sqlMod = await import('mssql');
      const sqlDriver = sqlMod.default ?? sqlMod;
      const cfg = parseMssqlConfig(rawMssqlConnStr);
      const pool = new (sqlDriver as any).ConnectionPool(cfg);
      await pool.connect();
      for (const ddl of MSSQL_TABLE_DDL) {
        await pool.request().query(ddl);
      }
      mssqlPool = pool;
      mssqlConnected = true;
      console.log('[arthapaper-msssql] Connected to Microsoft SQL Server (MSSQL) & schema verified.');
      return true;
    } catch (err) {
      mssqlPool = null;
      mssqlConnected = false;
      console.warn(
        '[arthapaper-msssql] MSSQL unavailable — running in-memory fallback mode:',
        err instanceof Error ? err.message : String(err)
      );
      return false;
    }
  })();

  return mssqlInitPromise;
}

// Start connecting eagerly when configured (non-blocking)
if (hasMssqlConfig) {
  void ensureMssqlReady();
}

// --- Value serialization helpers between JS <-> MSSQL ---

function encodeForMssql(val: unknown, col: ColumnMeta): unknown {
  if (val === undefined || val === null) return null;
  if (col.isJson) return typeof val === 'string' ? val : JSON.stringify(val);
  if (col.isBool) return Boolean(val);
  if (col.isDate) return val instanceof Date ? val : new Date(String(val));
  if (col.isBigInt) return typeof val === 'number' ? Math.trunc(val) : val;
  return val;
}

function decodeFromMssql(row: Record<string, unknown>, table: TableMeta): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [sqlKey, rawVal] of Object.entries(row)) {
    const col = table.bySqlName.get(sqlKey);
    if (!col) {
      out[sqlKey] = rawVal;
      continue;
    }
    let val = rawVal;
    if (col.isJson && typeof val === 'string') {
      try {
        val = JSON.parse(val);
      } catch {
        // leave string as-is
      }
    } else if (col.isBool && val !== null && val !== undefined) {
      val = Boolean(val);
    } else if (col.isBigInt && typeof val === 'string') {
      const n = Number(val);
      if (Number.isFinite(n)) val = n;
    }
    out[col.jsName] = val;
  }
  return out;
}

// --- Drizzle SQL AST compiler (parameterized T-SQL) & evaluator (in-memory fallback) ---

interface ParamBinding {
  name: string;
  value: unknown;
}

function isDrizzleColumn(node: any): boolean {
  return Boolean(node && typeof node === 'object' && typeof node.name === 'string' && 'table' in node && !('queryChunks' in node));
}

function isDrizzleParam(node: any): boolean {
  return Boolean(node && typeof node === 'object' && 'value' in node && !Array.isArray(node.value) && 'encoder' in node);
}

function isDrizzleStringChunk(node: any): boolean {
  return Boolean(node && typeof node === 'object' && Array.isArray(node.value) && !('encoder' in node));
}

function compileSqlExpr(expr: any, table: TableMeta, params: ParamBinding[]): string {
  if (!expr || !Array.isArray(expr.queryChunks)) {
    throw new Error('Unsupported SQL expression');
  }
  const parts: string[] = [];
  for (const chunk of expr.queryChunks) {
    if (isDrizzleStringChunk(chunk)) {
      const txt = (chunk.value as string[]).join('');
      if (txt === ' = ' || txt === ' != ' || txt === ' <> ' || txt === ' < ' || txt === ' <= ' || txt === ' > ' || txt === ' >= ' || txt === ' and ' || txt === ' or ' || txt === '(' || txt === ')' || txt === '' || txt === ' asc' || txt === ' desc' || txt === 'count(' || txt === 'max(' || txt === 'min(' || txt === 'sum(' || txt === '*') {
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
    } else if (chunk && typeof chunk === 'object' && Array.isArray(chunk.queryChunks)) {
      parts.push(compileSqlExpr(chunk, table, params));
    } else {
      throw new Error('Unsupported SQL chunk type');
    }
  }
  return parts.join('');
}

function getAggSpec(fields: Record<string, any> | undefined, table: TableMeta): { type: 'count' | 'max' | 'min' | 'sum'; alias: string; col?: ColumnMeta } | null {
  if (!fields || typeof fields !== 'object') return null;
  const entries = Object.entries(fields);
  if (entries.length !== 1) return null;
  const [alias, expr] = entries[0];
  if (!expr || !Array.isArray(expr.queryChunks)) return null;
  const first = expr.queryChunks[0];
  const fnRaw = isDrizzleStringChunk(first) ? first.value.join('').trim().toLowerCase() : '';
  if (fnRaw === 'count(') return { type: 'count', alias };
  if (fnRaw === 'max(' || fnRaw === 'min(' || fnRaw === 'sum(') {
    const colChunk = expr.queryChunks.find((c: any) => isDrizzleColumn(c));
    if (colChunk) {
      return {
        type: fnRaw.slice(0, -1) as 'max' | 'min' | 'sum',
        alias,
        col: assertSqlCol(table, colChunk.name),
      };
    }
  }
  return null;
}

function compileOrderBy(orderExprs: any[], table: TableMeta): string {
  const clauses: string[] = [];
  for (const expr of orderExprs) {
    if (!expr || !Array.isArray(expr.queryChunks)) continue;
    const colChunk = expr.queryChunks.find((c: any) => isDrizzleColumn(c));
    if (!colChunk) continue;
    const col = assertSqlCol(table, colChunk.name);
    const hasDesc = expr.queryChunks.some(
      (c: any) => isDrizzleStringChunk(c) && /\bdesc\b/i.test(c.value.join(''))
    );
    clauses.push(`${quoteId(col.sqlName)} ${hasDesc ? 'DESC' : 'ASC'}`);
  }
  return clauses.length ? ` ORDER BY ${clauses.join(', ')}` : '';
}

function getConflictCols(conflictArg: any, table: TableMeta): ColumnMeta[] {
  const raw = conflictArg?.target;
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .filter((c: any) => isDrizzleColumn(c))
    .map((c: any) => assertSqlCol(table, c.name));
}

// --- In-memory fallback evaluator (strictly for preview/offline when MSSQL is unreachable) ---

const memoryTables = new Map<string, Record<string, any>[]>();
const memoryAutoId = new Map<string, number>();

function getMemRows(tableName: string): Record<string, any>[] {
  let rows = memoryTables.get(tableName);
  if (!rows) {
    rows = [];
    memoryTables.set(tableName, rows);
  }
  return rows;
}

function nextMemId(tableName: string): number {
  const cur = (memoryAutoId.get(tableName) || 0) + 1;
  memoryAutoId.set(tableName, cur);
  return cur;
}

function evalConditionInMem(row: Record<string, any>, cond: any, table: TableMeta): boolean {
  if (!cond || !Array.isArray(cond.queryChunks)) return true;
  const qc = cond.queryChunks;

  // Unwrap wrapping parens: ["("], inner..., [")"]
  if (
    qc.length >= 3 &&
    isDrizzleStringChunk(qc[0]) &&
    qc[0].value.join('').trim() === '(' &&
    isDrizzleStringChunk(qc[qc.length - 1]) &&
    qc[qc.length - 1].value.join('').trim() === ')'
  ) {
    const inner = qc.slice(1, -1);
    if (inner.length === 1 && Array.isArray(inner[0]?.queryChunks)) {
      return evalConditionInMem(row, inner[0], table);
    }
  }

  // Compound logical node: child (and|or) child ...
  const hasLogicOp = qc.some(
    (c: any) => isDrizzleStringChunk(c) && /^\s*(and|or)\s*$/i.test(c.value.join(''))
  );
  if (hasLogicOp) {
    const isOr = qc.some((c: any) => isDrizzleStringChunk(c) && /^\s*or\s*$/i.test(c.value.join('')));
    const subExprs = qc.filter((c: any) => c && typeof c === 'object' && Array.isArray(c.queryChunks));
    if (subExprs.length > 0) {
      return isOr
        ? subExprs.some((s: any) => evalConditionInMem(row, s, table))
        : subExprs.every((s: any) => evalConditionInMem(row, s, table));
    }
  }

  // Single nested wrapper
  const nestedOnly = qc.filter((c: any) => c && typeof c === 'object' && Array.isArray(c.queryChunks));
  const hasCol = qc.some((c: any) => isDrizzleColumn(c));
  if (!hasCol && nestedOnly.length === 1) {
    return evalConditionInMem(row, nestedOnly[0], table);
  }

  // Leaf comparison: col <op> param
  const colChunk = qc.find((c: any) => isDrizzleColumn(c));
  const opChunk = qc.find(
    (c: any) => isDrizzleStringChunk(c) && /^\s*(=|!=|<>|<=|>=|<|>|is null|is not null)\s*$/i.test(c.value.join(''))
  );
  const paramChunk = qc.find((c: any) => isDrizzleParam(c));

  if (!colChunk || !opChunk) return true;
  const col = assertSqlCol(table, colChunk.name);
  const actual = row[col.jsName];
  const op = opChunk.value.join('').trim().toLowerCase();
  if (op === 'is null') return actual === null || actual === undefined;
  if (op === 'is not null') return actual !== null && actual !== undefined;

  const expected = paramChunk ? paramChunk.value : undefined;
  switch (op) {
    case '=':
      return actual === expected;
    case '!=':
    case '<>':
      return actual !== expected;
    case '<':
      return actual < expected;
    case '<=':
      return actual <= expected;
    case '>':
      return actual > expected;
    case '>=':
      return actual >= expected;
    default:
      return true;
  }
}

function sortInMem(rows: Record<string, any>[], orderExprs: any[], table: TableMeta): Record<string, any>[] {
  if (!orderExprs.length) return rows;
  const specs = orderExprs
    .map((expr) => {
      if (!expr || !Array.isArray(expr.queryChunks)) return null;
      const colChunk = expr.queryChunks.find((c: any) => isDrizzleColumn(c));
      if (!colChunk) return null;
      const col = assertSqlCol(table, colChunk.name);
      const isDesc = expr.queryChunks.some(
        (c: any) => isDrizzleStringChunk(c) && /\bdesc\b/i.test(c.value.join(''))
      );
      return { jsName: col.jsName, isDesc };
    })
    .filter((s): s is { jsName: string; isDesc: boolean } => Boolean(s));

  if (!specs.length) return rows;
  return [...rows].sort((a, b) => {
    for (const s of specs) {
      const av = a[s.jsName];
      const bv = b[s.jsName];
      if (av === bv) continue;
      const aCmp = av instanceof Date ? av.getTime() : av;
      const bCmp = bv instanceof Date ? bv.getTime() : bv;
      if (aCmp === undefined || aCmp === null) return s.isDesc ? 1 : -1;
      if (bCmp === undefined || bCmp === null) return s.isDesc ? -1 : 1;
      if (aCmp < bCmp) return s.isDesc ? 1 : -1;
      if (aCmp > bCmp) return s.isDesc ? -1 : 1;
    }
    return 0;
  });
}

function memDefaultsForInsert(table: TableMeta, raw: Record<string, any>): Record<string, any> {
  const now = new Date();
  const row: Record<string, any> = {};
  for (const col of table.byJsName.values()) {
    if (col.jsName in raw && raw[col.jsName] !== undefined) {
      row[col.jsName] = raw[col.jsName];
    } else if (col.jsName === 'id' && table.sqlName !== 'integration_state') {
      row[col.jsName] = nextMemId(table.sqlName);
    } else if (col.jsName === 'createdAt' || col.jsName === 'updatedAt' || col.jsName === 'openedAt' || col.jsName === 'closedAt') {
      row[col.jsName] = now;
    } else if (
      col.hasDefault &&
      col.defaultVal !== undefined &&
      !(typeof col.defaultVal === 'object' && col.defaultVal !== null && 'queryChunks' in col.defaultVal)
    ) {
      row[col.jsName] =
        col.defaultVal && typeof col.defaultVal === 'object'
          ? JSON.parse(JSON.stringify(col.defaultVal))
          : col.defaultVal;
    } else if (col.isBool) {
      row[col.jsName] = false;
    } else if (col.isJson) {
      row[col.jsName] = col.jsName === 'symbolsJson' ? [] : {};
    } else {
      row[col.jsName] = null;
    }
  }
  return row;
}

function projectRow(row: Record<string, any>, fields: Record<string, any> | undefined, table: TableMeta): Record<string, any> {
  if (!fields || typeof fields !== 'object') return { ...row };
  const out: Record<string, any> = {};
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

// --- Unified db interface (real MSSQL via parameterized T-SQL, automatic in-memory fallback offline) ---

export const db: any = {
  select: (fields?: Record<string, any>) => {
    let table: TableMeta | null = null;
    let condition: any = null;
    let orderExprs: any[] = [];
    let limitCount: number | null = null;

    const execute = async (): Promise<any[]> => {
      if (!table) return [];
      const activeTable = table;
      const connected = await ensureMssqlReady();
      const agg = getAggSpec(fields, activeTable);

      if (connected && mssqlPool) {
        const req = mssqlPool.request();
        const params: ParamBinding[] = [];
        const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;

        let selectClause = '*';
        if (agg) {
          if (agg.type === 'count') {
            selectClause = `COUNT(*) AS ${quoteId(agg.alias)}`;
          } else if (agg.col) {
            selectClause = `${agg.type.toUpperCase()}(${quoteId(agg.col.sqlName)}) AS ${quoteId(agg.alias)}`;
          }
        } else if (fields && typeof fields === 'object') {
          const proj: string[] = [];
          for (const [alias, expr] of Object.entries(fields)) {
            if (isDrizzleColumn(expr)) {
              const col = assertSqlCol(activeTable, expr.name);
              proj.push(`${quoteId(col.sqlName)} AS ${quoteId(alias)}`);
            }
          }
          if (proj.length > 0) selectClause = proj.join(', ');
        }

        const topClause = !agg && typeof limitCount === 'number' && limitCount >= 0 ? `TOP (${Math.trunc(limitCount)}) ` : '';
        const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : '';
        const orderClause = !agg ? compileOrderBy(orderExprs, activeTable) : '';
        for (const p of params) {
          req.input(p.name, p.value);
        }
        const query = `SELECT ${topClause}${selectClause} FROM ${tblSql}${whereClause}${orderClause}`;
        const result = await req.query(query);
        const rows = (result.recordset || []) as Record<string, unknown>[];
        if (agg) return rows;
        if (fields && typeof fields === 'object') {
          return rows.map((r) => {
            const out: Record<string, unknown> = {};
            for (const [alias, expr] of Object.entries(fields)) {
              let v = r[alias];
              if (isDrizzleColumn(expr)) {
                const col = assertSqlCol(activeTable, expr.name);
                if (col.isJson && typeof v === 'string') {
                  try {
                    v = JSON.parse(v);
                  } catch {
                    // keep string
                  }
                } else if (col.isBool && v !== null && v !== undefined) {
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

      // In-memory fallback
      const srcRows = getMemRows(activeTable.sqlName);
      let filtered = condition ? srcRows.filter((r) => evalConditionInMem(r, condition, activeTable)) : [...srcRows];
      if (agg) {
        if (agg.type === 'count') return [{ [agg.alias]: filtered.length }];
        if (agg.col) {
          const vals = filtered
            .map((r) => r[agg.col!.jsName])
            .filter((v) => typeof v === 'number' && Number.isFinite(v));
          if (agg.type === 'max') return [{ [agg.alias]: vals.length ? Math.max(...vals) : null }];
          if (agg.type === 'min') return [{ [agg.alias]: vals.length ? Math.min(...vals) : null }];
          if (agg.type === 'sum') return [{ [agg.alias]: vals.reduce((a, b) => a + b, 0) }];
        }
      }
      filtered = sortInMem(filtered, orderExprs, activeTable);
      if (typeof limitCount === 'number' && limitCount >= 0) {
        filtered = filtered.slice(0, limitCount);
      }
      return filtered.map((r) => projectRow(r, fields, activeTable));
    };

    let memo: Promise<any[]> | null = null;
    const run = () => {
      if (!memo) memo = execute();
      return memo;
    };

    const chain: any = {
      from: (t: any) => {
        table = assertTableMeta(t);
        return chain;
      },
      where: (c: any) => {
        condition = c;
        return chain;
      },
      orderBy: (...args: any[]) => {
        orderExprs = args;
        return chain;
      },
      limit: (n: number) => {
        limitCount = n;
        return chain;
      },
      then: (resolve?: any, reject?: any) => run().then(resolve, reject),
      catch: (reject?: any) => run().catch(reject),
      finally: (f?: any) => run().finally(f),
    };
    return chain;
  },

  insert: (t: any) => {
    const activeTable = assertTableMeta(t);
    return {
      values: (val: Record<string, any> | Record<string, any>[]) => {
        const rawItems = Array.isArray(val) ? val : [val];
        let ignoreConflicts = false;
        let conflictTargetCols: ColumnMeta[] = [];

        const execute = async (): Promise<any[]> => {
          const connected = await ensureMssqlReady();
          if (connected && mssqlPool) {
            const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
            const insertedRows: any[] = [];
            for (const item of rawItems) {
              const req = mssqlPool.request();
              const cols: ColumnMeta[] = [];
              const paramNames: string[] = [];
              let pIdx = 0;
              for (const [k, rawV] of Object.entries(item)) {
                if (rawV === undefined) continue;
                const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
                if (!col) continue;
                const pName = `v${pIdx++}`;
                req.input(pName, encodeForMssql(rawV, col));
                cols.push(col);
                paramNames.push(`@${pName}`);
              }
              const colList = cols.map((c) => quoteId(c.sqlName)).join(', ');
              const valList = paramNames.join(', ');

              let sqlText = `INSERT INTO ${tblSql} (${colList}) OUTPUT INSERTED.* VALUES (${valList})`;
              if (ignoreConflicts && conflictTargetCols.length > 0) {
                const checks: string[] = [];
                for (const cCol of conflictTargetCols) {
                  const cVal = item[cCol.jsName] !== undefined ? item[cCol.jsName] : item[cCol.sqlName];
                  if (cVal === undefined) continue;
                  const cParam = `c${pIdx++}`;
                  req.input(cParam, encodeForMssql(cVal, cCol));
                  checks.push(`${quoteId(cCol.sqlName)} = @${cParam}`);
                }
                if (checks.length > 0) {
                  sqlText = `IF NOT EXISTS (SELECT 1 FROM ${tblSql} WHERE ${checks.join(' AND ')}) BEGIN INSERT INTO ${tblSql} (${colList}) OUTPUT INSERTED.* VALUES (${valList}) END`;
                }
              }

              try {
                const result = await req.query(sqlText);
                for (const r of (result.recordset || []) as Record<string, unknown>[]) {
                  insertedRows.push(decodeFromMssql(r, activeTable));
                }
              } catch (err: any) {
                // Ignore SQL Server unique constraint violation on onConflictDoNothing
                if (ignoreConflicts && (err?.number === 2627 || err?.number === 2601)) {
                  continue;
                }
                throw err;
              }
            }
            return insertedRows;
          }

          // In-memory fallback
          const rows = getMemRows(activeTable.sqlName);
          const inserted: Record<string, any>[] = [];
          for (const item of rawItems) {
            if (ignoreConflicts) {
              const targetSets: ColumnMeta[][] = [];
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
                const hasIncoming = cols.every((c) => item[c.jsName] !== undefined || item[c.sqlName] !== undefined);
                if (!hasIncoming) return false;
                return rows.some((existing) =>
                  cols.every((c) => {
                    const incoming = item[c.jsName] !== undefined ? item[c.jsName] : item[c.sqlName];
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

        let memo: Promise<any[]> | null = null;
        const run = () => {
          if (!memo) memo = execute();
          return memo;
        };

        const chain: any = {
          onConflictDoNothing: (cfg?: any) => {
            ignoreConflicts = true;
            const parsed = getConflictCols(cfg, activeTable);
            conflictTargetCols = parsed.length > 0 ? parsed : activeTable.primaryCols;
            return chain;
          },
          returning: () => run(),
          then: (resolve?: any, reject?: any) => run().then(resolve, reject),
          catch: (reject?: any) => run().catch(reject),
          finally: (f?: any) => run().finally(f),
        };
        return chain;
      },
    };
  },

  update: (t: any) => {
    const activeTable = assertTableMeta(t);
    return {
      set: (patch: Record<string, any>) => {
        let condition: any = null;

        const execute = async (): Promise<any[]> => {
          const connected = await ensureMssqlReady();
          if (connected && mssqlPool) {
            const req = mssqlPool.request();
            const params: ParamBinding[] = [];
            const sets: string[] = [];
            let pIdx = 0;
            for (const [k, rawV] of Object.entries(patch)) {
              if (rawV === undefined) continue;
              const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
              if (!col) continue;
              const pName = `u${pIdx++}`;
              req.input(pName, encodeForMssql(rawV, col));
              sets.push(`${quoteId(col.sqlName)} = @${pName}`);
            }
            if (sets.length === 0) return [];
            const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
            const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : '';
            for (const p of params) {
              req.input(p.name, p.value);
            }
            const sqlText = `UPDATE ${tblSql} SET ${sets.join(', ')} OUTPUT INSERTED.*${whereClause}`;
            const result = await req.query(sqlText);
            return ((result.recordset || []) as Record<string, unknown>[]).map((r) => decodeFromMssql(r, activeTable));
          }

          // In-memory fallback
          const rows = getMemRows(activeTable.sqlName);
          const updated: Record<string, any>[] = [];
          for (let i = 0; i < rows.length; i++) {
            if (!condition || evalConditionInMem(rows[i], condition, activeTable)) {
              const next = { ...rows[i] };
              for (const [k, rawV] of Object.entries(patch)) {
                if (rawV === undefined) continue;
                const col = activeTable.byJsName.get(k) || activeTable.bySqlName.get(k);
                if (col) next[col.jsName] = rawV;
              }
              rows[i] = next;
              updated.push({ ...next });
            }
          }
          return updated;
        };

        let memo: Promise<any[]> | null = null;
        const run = () => {
          if (!memo) memo = execute();
          return memo;
        };

        const chain: any = {
          where: (c: any) => {
            condition = c;
            return chain;
          },
          returning: () => run(),
          then: (resolve?: any, reject?: any) => run().then(resolve, reject),
          catch: (reject?: any) => run().catch(reject),
          finally: (f?: any) => run().finally(f),
        };
        return chain;
      },
    };
  },

  delete: (t: any) => {
    const activeTable = assertTableMeta(t);
    let condition: any = null;

    const execute = async (): Promise<any[]> => {
      const connected = await ensureMssqlReady();
      if (connected && mssqlPool) {
        const req = mssqlPool.request();
        const params: ParamBinding[] = [];
        const tblSql = `[dbo].${quoteId(activeTable.sqlName)}`;
        const whereClause = condition ? ` WHERE ${compileSqlExpr(condition, activeTable, params)}` : '';
        for (const p of params) {
          req.input(p.name, p.value);
        }
        await req.query(`DELETE FROM ${tblSql}${whereClause}`);
        return [];
      }

      // In-memory fallback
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

    let memo: Promise<any[]> | null = null;
    const run = () => {
      if (!memo) memo = execute();
      return memo;
    };

    const chain: any = {
      where: (c: any) => {
        condition = c;
        return chain;
      },
      then: (resolve?: any, reject?: any) => run().then(resolve, reject),
      catch: (reject?: any) => run().catch(reject),
      finally: (f?: any) => run().finally(f),
    };
    return chain;
  },
};
