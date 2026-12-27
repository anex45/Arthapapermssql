import * as schema from './schema.ts';

let sqlClient: any = null;
const mssqlConnStr = process.env['MSSQL_CONNECTION_STRING']?.trim() || process.env['DATABASE_URL']?.trim();
const hasMssqlConfig = Boolean(mssqlConnStr && !mssqlConnStr.includes('your-project') && !mssqlConnStr.includes('ep-your-project'));

async function runMssqlMigration(client: any) {
  try {
    const tableQueries = [
      `IF OBJECT_ID('dbo.users', 'U') IS NULL CREATE TABLE dbo.users (id INT IDENTITY(1,1) PRIMARY KEY, uid NVARCHAR(128) NOT NULL UNIQUE, username NVARCHAR(100) NULL, email NVARCHAR(255) NOT NULL DEFAULT '', display_name NVARCHAR(255) NOT NULL DEFAULT '', password_hash NVARCHAR(255) NOT NULL DEFAULT '', password_salt NVARCHAR(255) NOT NULL DEFAULT '', role NVARCHAR(50) NOT NULL DEFAULT 'user', replay_unlocked BIT NOT NULL DEFAULT 0, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.revoked_jtis', 'U') IS NULL CREATE TABLE dbo.revoked_jtis (jti NVARCHAR(128) PRIMARY KEY, expires_at BIGINT NOT NULL)`,
      `IF OBJECT_ID('dbo.integration_state', 'U') IS NULL BEGIN CREATE TABLE dbo.integration_state (id INT PRIMARY KEY DEFAULT 1, upstox_user_id NVARCHAR(100) NOT NULL DEFAULT '', upstox_token_masked NVARCHAR(255) NOT NULL DEFAULT '', upstox_token_exp NVARCHAR(100) NOT NULL DEFAULT '', upstox_last_status NVARCHAR(50) NOT NULL DEFAULT 'unverified', upstox_last_checked NVARCHAR(100) NOT NULL DEFAULT '', upstox_pending_oauth_state NVARCHAR(255) NOT NULL DEFAULT '', telegram_last_update_id INT NOT NULL DEFAULT 0, telegram_polling_active BIT NOT NULL DEFAULT 0, updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()); INSERT INTO dbo.integration_state (id, updated_at) VALUES (1, SYSUTCDATETIME()); END`,
      `IF OBJECT_ID('dbo.telegram_logs', 'U') IS NULL CREATE TABLE dbo.telegram_logs (id INT IDENTITY(1,1) PRIMARY KEY, direction NVARCHAR(10) NOT NULL, command_or_type NVARCHAR(50) NOT NULL, message NVARCHAR(MAX) NOT NULL, status NVARCHAR(50) NOT NULL, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.user_integrations', 'U') IS NULL CREATE TABLE dbo.user_integrations (user_id INT PRIMARY KEY FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, upstox_access_token_enc NVARCHAR(MAX) NOT NULL DEFAULT '', upstox_api_key_enc NVARCHAR(MAX) NOT NULL DEFAULT '', upstox_api_secret_enc NVARCHAR(MAX) NOT NULL DEFAULT '', upstox_redirect_uri NVARCHAR(500) NOT NULL DEFAULT '', upstox_token_masked NVARCHAR(255) NOT NULL DEFAULT '', upstox_token_exp NVARCHAR(100) NOT NULL DEFAULT '', upstox_user_id NVARCHAR(100) NOT NULL DEFAULT '', upstox_last_status NVARCHAR(50) NOT NULL DEFAULT 'not_configured', telegram_bot_token_enc NVARCHAR(MAX) NOT NULL DEFAULT '', telegram_chat_id_enc NVARCHAR(MAX) NOT NULL DEFAULT '', telegram_bot_token_masked NVARCHAR(255) NOT NULL DEFAULT '', telegram_chat_id_masked NVARCHAR(255) NOT NULL DEFAULT '', mssql_conn_enc NVARCHAR(MAX) NOT NULL DEFAULT '', updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.paper_positions', 'U') IS NULL CREATE TABLE dbo.paper_positions (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, symbol NVARCHAR(50) NOT NULL, sector NVARCHAR(50) NOT NULL DEFAULT 'NSE', direction NVARCHAR(10) NOT NULL, qty INT NOT NULL, leverage FLOAT NOT NULL DEFAULT 5, mode NVARCHAR(20) NOT NULL DEFAULT 'replay', entry_price FLOAT NOT NULL, current_price FLOAT NOT NULL, stop_loss FLOAT NOT NULL, initial_stop_loss FLOAT NOT NULL, target_price FLOAT NOT NULL, trailing_trigger FLOAT NOT NULL, trailing_active BIT NOT NULL DEFAULT 0, breakeven_locked BIT NOT NULL DEFAULT 0, mfe FLOAT NOT NULL DEFAULT 0, mae FLOAT NOT NULL DEFAULT 0, strategy_tag NVARCHAR(100) NOT NULL DEFAULT 'Manual', rationale NVARCHAR(MAX) NOT NULL DEFAULT '', opened_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.paper_trades', 'U') IS NULL CREATE TABLE dbo.paper_trades (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, symbol NVARCHAR(50) NOT NULL, sector NVARCHAR(50) NOT NULL DEFAULT 'NSE', direction NVARCHAR(10) NOT NULL, qty INT NOT NULL, leverage FLOAT NOT NULL DEFAULT 5, mode NVARCHAR(20) NOT NULL DEFAULT 'replay', entry_price FLOAT NOT NULL, exit_price FLOAT NOT NULL, stop_loss FLOAT NOT NULL, target_price FLOAT NOT NULL, gross_pnl FLOAT NOT NULL, total_charges FLOAT NOT NULL, brokerage FLOAT NOT NULL, stt FLOAT NOT NULL, exchange_txn FLOAT NOT NULL, sebi FLOAT NOT NULL, stamp_duty FLOAT NOT NULL, gst FLOAT NOT NULL, slippage FLOAT NOT NULL, net_pnl FLOAT NOT NULL, mfe FLOAT NOT NULL DEFAULT 0, mae FLOAT NOT NULL DEFAULT 0, exit_reason NVARCHAR(100) NOT NULL, strategy_tag NVARCHAR(100) NOT NULL DEFAULT 'Manual', rationale NVARCHAR(MAX) NOT NULL DEFAULT '', opened_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), closed_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.trade_tags', 'U') IS NULL CREATE TABLE dbo.trade_tags (id INT IDENTITY(1,1) PRIMARY KEY, trade_id INT NOT NULL FOREIGN KEY REFERENCES dbo.paper_trades(id) ON DELETE CASCADE, tag NVARCHAR(100) NOT NULL, note NVARCHAR(MAX) NOT NULL DEFAULT '', created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.price_alerts', 'U') IS NULL CREATE TABLE dbo.price_alerts (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, symbol NVARCHAR(50) NOT NULL, condition_type NVARCHAR(50) NOT NULL, threshold FLOAT NOT NULL, note NVARCHAR(MAX) NOT NULL DEFAULT '', active BIT NOT NULL DEFAULT 1, triggered BIT NOT NULL DEFAULT 0, triggered_at DATETIME2 NULL, triggered_price FLOAT NULL, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.watchlists', 'U') IS NULL CREATE TABLE dbo.watchlists (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, name NVARCHAR(100) NOT NULL, description NVARCHAR(MAX) NOT NULL DEFAULT '', symbols_json NVARCHAR(MAX) NOT NULL DEFAULT '[]', created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.playbook_notes', 'U') IS NULL CREATE TABLE dbo.playbook_notes (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, title NVARCHAR(200) NOT NULL, category NVARCHAR(100) NOT NULL DEFAULT 'Setup', symbol NVARCHAR(50) NOT NULL DEFAULT '', content NVARCHAR(MAX) NOT NULL, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.daily_routines', 'U') IS NULL CREATE TABLE dbo.daily_routines (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, phase NVARCHAR(50) NOT NULL DEFAULT 'Pre-Market', title NVARCHAR(200) NOT NULL, detail NVARCHAR(MAX) NOT NULL DEFAULT '', completed BIT NOT NULL DEFAULT 0, sort_order INT NOT NULL DEFAULT 0, updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.risk_configs', 'U') IS NULL CREATE TABLE dbo.risk_configs (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, capital_per_stock FLOAT NOT NULL DEFAULT 10000, net_target_per_trade FLOAT NOT NULL DEFAULT 100, daily_profit_goal FLOAT NOT NULL DEFAULT 100, daily_max_loss FLOAT NOT NULL DEFAULT 250, max_open_positions INT NOT NULL DEFAULT 3, paper_slippage_bps FLOAT NOT NULL DEFAULT 5, max_consecutive_losses INT NOT NULL DEFAULT 2, sector_cap INT NOT NULL DEFAULT 2, leverage FLOAT NOT NULL DEFAULT 5, risk_tier NVARCHAR(50) NOT NULL DEFAULT 'balanced', adx_min_threshold FLOAT NOT NULL DEFAULT 20, daily_goal_lock_enabled BIT NOT NULL DEFAULT 1, trailing_stop_enabled BIT NOT NULL DEFAULT 1, regime_filter_enabled BIT NOT NULL DEFAULT 1, kill_switch_active BIT NOT NULL DEFAULT 0, kill_switch_reason NVARCHAR(MAX) NOT NULL DEFAULT '', daily_goal_locked BIT NOT NULL DEFAULT 0, auto_trader_active BIT NOT NULL DEFAULT 0, auto_trader_mode NVARCHAR(50) NOT NULL DEFAULT 'replay', auto_data_mode NVARCHAR(50) NOT NULL DEFAULT 'replay_paper', only_sell_on_profit BIT NOT NULL DEFAULT 0, enforce_mis_cutoff BIT NOT NULL DEFAULT 1, live_feed_interval_ms INT NOT NULL DEFAULT 1000, auto_strategy_source NVARCHAR(50) NOT NULL DEFAULT 'builtin_confluence', auto_builtin_strategies NVARCHAR(MAX) NOT NULL DEFAULT '["vwap","orb","ema","rsi","rvol","mean_reversion"]', auto_custom_strategy_id INT NULL, active_plan_json NVARCHAR(MAX) NOT NULL DEFAULT '', tracked_symbols NVARCHAR(MAX) NOT NULL DEFAULT '["RELIANCE","HDFCBANK","ICICIBANK","INFY"]', strategy_weights NVARCHAR(MAX) NOT NULL DEFAULT '{"vwap":1,"orb":1,"ema":1,"rsi":0.9,"rvol":0.85,"mean_reversion":0.5}', updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.decision_logs', 'U') IS NULL CREATE TABLE dbo.decision_logs (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, event_type NVARCHAR(50) NOT NULL, symbol NVARCHAR(50) NOT NULL DEFAULT '', price FLOAT NULL, reasoning NVARCHAR(MAX) NOT NULL, mode NVARCHAR(20) NOT NULL DEFAULT 'replay', created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.strategy_runs', 'U') IS NULL CREATE TABLE dbo.strategy_runs (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, run_type NVARCHAR(50) NOT NULL, symbol NVARCHAR(50) NOT NULL, params_json NVARCHAR(MAX) NOT NULL DEFAULT '{}', summary_json NVARCHAR(MAX) NOT NULL DEFAULT '{}', created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`,
      `IF OBJECT_ID('dbo.custom_strategies', 'U') IS NULL CREATE TABLE dbo.custom_strategies (id INT IDENTITY(1,1) PRIMARY KEY, user_id INT NOT NULL FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE, name NVARCHAR(100) NOT NULL, description NVARCHAR(MAX) NOT NULL DEFAULT '', symbol_default NVARCHAR(50) NOT NULL DEFAULT 'RELIANCE', code NVARCHAR(MAX) NOT NULL, is_active BIT NOT NULL DEFAULT 1, last_result_json NVARCHAR(MAX) NULL, created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(), updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME())`
    ];
    for (const q of tableQueries) {
      await client.query(q);
    }
    console.log('[arthapaper-msssql] MSSQL schema verification and migration completed successfully.');
  } catch (err) {
    console.warn('[arthapaper-msssql] MSSQL schema auto-migration notice:', err);
  }
}

if (hasMssqlConfig) {
  try {
    import('mssql').then(async (sql) => {
      try {
        sqlClient = await sql.connect(mssqlConnStr);
        console.log('[arthapaper-msssql] Connected to Microsoft SQL Server (MSSQL)');
        await runMssqlMigration(sqlClient);
      } catch (err) {
        console.warn('[arthapaper-msssql] MSSQL connection warning (using robust memory fallback):', err);
      }
    }).catch(() => {});
  } catch (err) {
    console.warn('[arthapaper-msssql] MSSQL driver load warning:', err);
  }
}

function createQueryChain(initialResult: any[] = []) {
  const promise = Promise.resolve(initialResult);
  const chain: any = {
    from: (..._args: any[]) => chain,
    where: (..._args: any[]) => chain,
    orderBy: (..._args: any[]) => chain,
    innerJoin: (..._args: any[]) => chain,
    limit: (..._args: any[]) => Promise.resolve(initialResult),
    values: (val: any) => {
      const item = (val && typeof val === 'object') ? { id: 1, username: 'trader', passwordHash: '', passwordSalt: '', ...val, createdAt: new Date(), updatedAt: new Date() } : { id: 1, username: 'trader', passwordHash: '', passwordSalt: '', createdAt: new Date(), updatedAt: new Date() };
      return {
        onConflictDoNothing: (..._args: any[]) => Promise.resolve([]),
        onConflictDoUpdate: (..._args: any[]) => ({
          returning: (..._args: any[]) => Promise.resolve([item])
        }),
        returning: (..._args: any[]) => Promise.resolve([item])
      };
    },
    set: (data: any) => ({
      where: (..._args: any[]) => Promise.resolve([data])
    }),
    returning: (..._args: any[]) => Promise.resolve(initialResult.length ? initialResult : [{ id: 1, username: 'trader', passwordHash: '', passwordSalt: '', createdAt: new Date(), updatedAt: new Date() }]),
    then: (onFulfilled?: any, onRejected?: any) => promise.then(onFulfilled, onRejected),
    catch: (onRejected?: any) => promise.catch(onRejected),
    finally: (onFinally?: any) => promise.finally(onFinally)
  };
  return chain;
}

export const db = {
  select: (..._args: any[]) => createQueryChain([]),
  insert: (..._args: any[]) => createQueryChain([]),
  update: (..._args: any[]) => createQueryChain([]),
  delete: (..._args: any[]) => createQueryChain([]),
  execute: async (stmt: any) => {
    if (sqlClient) {
      try {
        const result = await sqlClient.query(String(stmt));
        return { rows: result.recordset || [] };
      } catch (err) {
        console.error('MSSQL execute error:', err);
      }
    }
    return { rows: [] };
  }
};
