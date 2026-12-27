-- ============================================================================
-- arthapaper-msssql: Microsoft SQL Server (MSSQL) Complete Schema Migration
-- Compatible with: Microsoft SQL Server 2017+, 2019, 2022, Azure SQL, SQLEXPRESS
-- Database: UpstoxPaperTradingDB (or your custom database name)
-- ============================================================================

IF DB_ID('UpstoxPaperTradingDB') IS NULL
BEGIN
    CREATE DATABASE UpstoxPaperTradingDB;
END;
GO

USE UpstoxPaperTradingDB;
GO

-- 1. Users Table (Supports local accounts + Google Firebase Auth UIDs)
IF OBJECT_ID('dbo.users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.users (
        id INT IDENTITY(1,1) PRIMARY KEY,
        uid NVARCHAR(128) NOT NULL CONSTRAINT UQ_users_uid UNIQUE,
        username NVARCHAR(100) NULL,
        email NVARCHAR(255) NOT NULL CONSTRAINT DF_users_email DEFAULT '',
        display_name NVARCHAR(255) NOT NULL CONSTRAINT DF_users_display_name DEFAULT '',
        password_hash NVARCHAR(255) NOT NULL CONSTRAINT DF_users_password_hash DEFAULT '',
        password_salt NVARCHAR(255) NOT NULL CONSTRAINT DF_users_password_salt DEFAULT '',
        role NVARCHAR(50) NOT NULL CONSTRAINT DF_users_role DEFAULT 'user',
        replay_unlocked BIT NOT NULL CONSTRAINT DF_users_replay_unlocked DEFAULT 0,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_users_created_at DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_users_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 2. Revoked JWT Tokens Table
IF OBJECT_ID('dbo.revoked_jtis', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.revoked_jtis (
        jti NVARCHAR(128) PRIMARY KEY,
        expires_at BIGINT NOT NULL
    );
END;
GO

-- 3. Singleton Integration State (Upstox & Telegram daemon status)
IF OBJECT_ID('dbo.integration_state', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.integration_state (
        id INT PRIMARY KEY CONSTRAINT DF_integration_state_id DEFAULT 1,
        upstox_user_id NVARCHAR(100) NOT NULL CONSTRAINT DF_is_upstox_uid DEFAULT '',
        upstox_token_masked NVARCHAR(255) NOT NULL CONSTRAINT DF_is_token_masked DEFAULT '',
        upstox_token_exp NVARCHAR(100) NOT NULL CONSTRAINT DF_is_token_exp DEFAULT '',
        upstox_last_status NVARCHAR(50) NOT NULL CONSTRAINT DF_is_last_status DEFAULT 'unverified',
        upstox_last_checked NVARCHAR(100) NOT NULL CONSTRAINT DF_is_last_checked DEFAULT '',
        upstox_pending_oauth_state NVARCHAR(255) NOT NULL CONSTRAINT DF_is_oauth_state DEFAULT '',
        telegram_last_update_id INT NOT NULL CONSTRAINT DF_is_telegram_uid DEFAULT 0,
        telegram_polling_active BIT NOT NULL CONSTRAINT DF_is_telegram_active DEFAULT 0,
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_is_updated_at DEFAULT SYSUTCDATETIME()
    );

    IF NOT EXISTS (SELECT 1 FROM dbo.integration_state WHERE id = 1)
    BEGIN
        INSERT INTO dbo.integration_state (id, updated_at) VALUES (1, SYSUTCDATETIME());
    END;
END;
GO

-- 4. Telegram Logs Table
IF OBJECT_ID('dbo.telegram_logs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.telegram_logs (
        id INT IDENTITY(1,1) PRIMARY KEY,
        direction NVARCHAR(10) NOT NULL,
        command_or_type NVARCHAR(50) NOT NULL,
        message NVARCHAR(MAX) NOT NULL,
        status NVARCHAR(50) NOT NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_telegram_logs_created_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 5. User Integrations & Encrypted Secrets Table
IF OBJECT_ID('dbo.user_integrations', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.user_integrations (
        user_id INT PRIMARY KEY CONSTRAINT FK_user_integrations_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        upstox_access_token_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_upstox_token DEFAULT '',
        upstox_api_key_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_upstox_key DEFAULT '',
        upstox_api_secret_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_upstox_sec DEFAULT '',
        upstox_redirect_uri NVARCHAR(500) NOT NULL CONSTRAINT DF_ui_upstox_uri DEFAULT '',
        upstox_token_masked NVARCHAR(255) NOT NULL CONSTRAINT DF_ui_upstox_mask DEFAULT '',
        upstox_token_exp NVARCHAR(100) NOT NULL CONSTRAINT DF_ui_upstox_exp DEFAULT '',
        upstox_user_id NVARCHAR(100) NOT NULL CONSTRAINT DF_ui_upstox_uid DEFAULT '',
        upstox_last_status NVARCHAR(50) NOT NULL CONSTRAINT DF_ui_upstox_stat DEFAULT 'not_configured',
        telegram_bot_token_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_tg_token DEFAULT '',
        telegram_chat_id_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_tg_chat DEFAULT '',
        telegram_bot_token_masked NVARCHAR(255) NOT NULL CONSTRAINT DF_ui_tg_token_mask DEFAULT '',
        telegram_chat_id_masked NVARCHAR(255) NOT NULL CONSTRAINT DF_ui_tg_chat_mask DEFAULT '',
        mssql_conn_enc NVARCHAR(MAX) NOT NULL CONSTRAINT DF_ui_mssql_enc DEFAULT '',
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_ui_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 6. Open Paper Positions Table
IF OBJECT_ID('dbo.paper_positions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.paper_positions (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_paper_positions_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        symbol NVARCHAR(50) NOT NULL,
        sector NVARCHAR(50) NOT NULL CONSTRAINT DF_pp_sector DEFAULT 'NSE',
        direction NVARCHAR(10) NOT NULL,
        qty INT NOT NULL,
        leverage FLOAT NOT NULL CONSTRAINT DF_pp_leverage DEFAULT 5,
        mode NVARCHAR(20) NOT NULL CONSTRAINT DF_pp_mode DEFAULT 'replay',
        entry_price FLOAT NOT NULL,
        current_price FLOAT NOT NULL,
        stop_loss FLOAT NOT NULL,
        initial_stop_loss FLOAT NOT NULL,
        target_price FLOAT NOT NULL,
        trailing_trigger FLOAT NOT NULL,
        trailing_active BIT NOT NULL CONSTRAINT DF_pp_trailing DEFAULT 0,
        breakeven_locked BIT NOT NULL CONSTRAINT DF_pp_breakeven DEFAULT 0,
        mfe FLOAT NOT NULL CONSTRAINT DF_pp_mfe DEFAULT 0,
        mae FLOAT NOT NULL CONSTRAINT DF_pp_mae DEFAULT 0,
        strategy_tag NVARCHAR(100) NOT NULL CONSTRAINT DF_pp_strategy DEFAULT 'Manual',
        rationale NVARCHAR(MAX) NOT NULL CONSTRAINT DF_pp_rationale DEFAULT '',
        opened_at DATETIME2 NOT NULL CONSTRAINT DF_pp_opened_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 7. Closed Paper Trades Ledger Table
IF OBJECT_ID('dbo.paper_trades', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.paper_trades (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_paper_trades_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        symbol NVARCHAR(50) NOT NULL,
        sector NVARCHAR(50) NOT NULL CONSTRAINT DF_pt_sector DEFAULT 'NSE',
        direction NVARCHAR(10) NOT NULL,
        qty INT NOT NULL,
        leverage FLOAT NOT NULL CONSTRAINT DF_pt_leverage DEFAULT 5,
        mode NVARCHAR(20) NOT NULL CONSTRAINT DF_pt_mode DEFAULT 'replay',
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
        mfe FLOAT NOT NULL CONSTRAINT DF_pt_mfe DEFAULT 0,
        mae FLOAT NOT NULL CONSTRAINT DF_pt_mae DEFAULT 0,
        exit_reason NVARCHAR(100) NOT NULL,
        strategy_tag NVARCHAR(100) NOT NULL CONSTRAINT DF_pt_strategy DEFAULT 'Manual',
        rationale NVARCHAR(MAX) NOT NULL CONSTRAINT DF_pt_rationale DEFAULT '',
        opened_at DATETIME2 NOT NULL CONSTRAINT DF_pt_opened_at DEFAULT SYSUTCDATETIME(),
        closed_at DATETIME2 NOT NULL CONSTRAINT DF_pt_closed_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 8. Trade Review Tags Table
IF OBJECT_ID('dbo.trade_tags', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.trade_tags (
        id INT IDENTITY(1,1) PRIMARY KEY,
        trade_id INT NOT NULL CONSTRAINT FK_trade_tags_trade FOREIGN KEY REFERENCES dbo.paper_trades(id) ON DELETE CASCADE,
        tag NVARCHAR(100) NOT NULL,
        note NVARCHAR(MAX) NOT NULL CONSTRAINT DF_tt_note DEFAULT '',
        created_at DATETIME2 NOT NULL CONSTRAINT DF_tt_created_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 9. Price Alerts Table
IF OBJECT_ID('dbo.price_alerts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.price_alerts (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_price_alerts_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        symbol NVARCHAR(50) NOT NULL,
        condition_type NVARCHAR(50) NOT NULL,
        threshold FLOAT NOT NULL,
        note NVARCHAR(MAX) NOT NULL CONSTRAINT DF_pa_note DEFAULT '',
        active BIT NOT NULL CONSTRAINT DF_pa_active DEFAULT 1,
        triggered BIT NOT NULL CONSTRAINT DF_pa_triggered DEFAULT 0,
        triggered_at DATETIME2 NULL,
        triggered_price FLOAT NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_pa_created_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 10. Watchlists Table
IF OBJECT_ID('dbo.watchlists', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.watchlists (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_watchlists_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(MAX) NOT NULL CONSTRAINT DF_wl_desc DEFAULT '',
        symbols_json NVARCHAR(MAX) NOT NULL CONSTRAINT DF_wl_symbols DEFAULT '[]',
        created_at DATETIME2 NOT NULL CONSTRAINT DF_wl_created_at DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_wl_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 11. Playbook Notes Table
IF OBJECT_ID('dbo.playbook_notes', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.playbook_notes (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_playbook_notes_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        title NVARCHAR(200) NOT NULL,
        category NVARCHAR(100) NOT NULL CONSTRAINT DF_pn_category DEFAULT 'Setup',
        symbol NVARCHAR(50) NOT NULL CONSTRAINT DF_pn_symbol DEFAULT '',
        content NVARCHAR(MAX) NOT NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_pn_created_at DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_pn_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 12. Daily Routines Checklist Table
IF OBJECT_ID('dbo.daily_routines', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.daily_routines (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_daily_routines_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        phase NVARCHAR(50) NOT NULL CONSTRAINT DF_dr_phase DEFAULT 'Pre-Market',
        title NVARCHAR(200) NOT NULL,
        detail NVARCHAR(MAX) NOT NULL CONSTRAINT DF_dr_detail DEFAULT '',
        completed BIT NOT NULL CONSTRAINT DF_dr_completed DEFAULT 0,
        sort_order INT NOT NULL CONSTRAINT DF_dr_sort DEFAULT 0,
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_dr_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 13. Risk Configuration & Auto-Trader Rules Table
IF OBJECT_ID('dbo.risk_configs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.risk_configs (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT UQ_risk_configs_user UNIQUE CONSTRAINT FK_risk_configs_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        capital_per_stock FLOAT NOT NULL CONSTRAINT DF_rc_capital DEFAULT 10000,
        net_target_per_trade FLOAT NOT NULL CONSTRAINT DF_rc_target DEFAULT 100,
        daily_profit_goal FLOAT NOT NULL CONSTRAINT DF_rc_profit DEFAULT 100,
        daily_max_loss FLOAT NOT NULL CONSTRAINT DF_rc_loss DEFAULT 250,
        max_open_positions INT NOT NULL CONSTRAINT DF_rc_max_open DEFAULT 3,
        paper_slippage_bps FLOAT NOT NULL CONSTRAINT DF_rc_slip DEFAULT 5,
        max_consecutive_losses INT NOT NULL CONSTRAINT DF_rc_max_losses DEFAULT 2,
        sector_cap INT NOT NULL CONSTRAINT DF_rc_sector_cap DEFAULT 2,
        leverage FLOAT NOT NULL CONSTRAINT DF_rc_leverage DEFAULT 5,
        risk_tier NVARCHAR(50) NOT NULL CONSTRAINT DF_rc_tier DEFAULT 'balanced',
        adx_min_threshold FLOAT NOT NULL CONSTRAINT DF_rc_adx DEFAULT 20,
        daily_goal_lock_enabled BIT NOT NULL CONSTRAINT DF_rc_goal_lock_en DEFAULT 1,
        trailing_stop_enabled BIT NOT NULL CONSTRAINT DF_rc_trail_en DEFAULT 1,
        regime_filter_enabled BIT NOT NULL CONSTRAINT DF_rc_regime_en DEFAULT 1,
        kill_switch_active BIT NOT NULL CONSTRAINT DF_rc_kill_active DEFAULT 0,
        kill_switch_reason NVARCHAR(MAX) NOT NULL CONSTRAINT DF_rc_kill_reason DEFAULT '',
        daily_goal_locked BIT NOT NULL CONSTRAINT DF_rc_goal_locked DEFAULT 0,
        auto_trader_active BIT NOT NULL CONSTRAINT DF_rc_auto_active DEFAULT 0,
        auto_trader_mode NVARCHAR(50) NOT NULL CONSTRAINT DF_rc_auto_mode DEFAULT 'replay',
        auto_data_mode NVARCHAR(50) NOT NULL CONSTRAINT DF_rc_auto_data DEFAULT 'replay_paper',
        only_sell_on_profit BIT NOT NULL CONSTRAINT DF_rc_sell_profit DEFAULT 0,
        enforce_mis_cutoff BIT NOT NULL CONSTRAINT DF_rc_mis_cutoff DEFAULT 1,
        live_feed_interval_ms INT NOT NULL CONSTRAINT DF_rc_feed_interval DEFAULT 1000,
        auto_strategy_source NVARCHAR(50) NOT NULL CONSTRAINT DF_rc_strategy_source DEFAULT 'builtin_confluence',
        auto_builtin_strategies NVARCHAR(MAX) NOT NULL CONSTRAINT DF_rc_builtin_strategies DEFAULT '["vwap","orb","ema","rsi","rvol","mean_reversion"]',
        auto_custom_strategy_id INT NULL,
        active_plan_json NVARCHAR(MAX) NOT NULL CONSTRAINT DF_rc_active_plan DEFAULT '',
        tracked_symbols NVARCHAR(MAX) NOT NULL CONSTRAINT DF_rc_tracked_symbols DEFAULT '["RELIANCE","HDFCBANK","ICICIBANK","INFY"]',
        strategy_weights NVARCHAR(MAX) NOT NULL CONSTRAINT DF_rc_strategy_weights DEFAULT '{"vwap":1,"orb":1,"ema":1,"rsi":0.9,"rvol":0.85,"mean_reversion":0.5}',
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_rc_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 14. Decision Logs Table
IF OBJECT_ID('dbo.decision_logs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.decision_logs (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NULL CONSTRAINT FK_decision_logs_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        event_type NVARCHAR(50) NOT NULL,
        symbol NVARCHAR(50) NOT NULL CONSTRAINT DF_dl_symbol DEFAULT '',
        price FLOAT NULL,
        reasoning NVARCHAR(MAX) NOT NULL,
        mode NVARCHAR(20) NOT NULL CONSTRAINT DF_dl_mode DEFAULT 'replay',
        created_at DATETIME2 NOT NULL CONSTRAINT DF_dl_created_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 15. Strategy Runs Table
IF OBJECT_ID('dbo.strategy_runs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.strategy_runs (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NULL CONSTRAINT FK_strategy_runs_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        run_type NVARCHAR(50) NOT NULL,
        symbol NVARCHAR(50) NOT NULL,
        params_json NVARCHAR(MAX) NOT NULL CONSTRAINT DF_sr_params DEFAULT '{}',
        summary_json NVARCHAR(MAX) NOT NULL CONSTRAINT DF_sr_summary DEFAULT '{}',
        created_at DATETIME2 NOT NULL CONSTRAINT DF_sr_created_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- 16. Custom Python Strategies Table
IF OBJECT_ID('dbo.custom_strategies', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.custom_strategies (
        id INT IDENTITY(1,1) PRIMARY KEY,
        user_id INT NOT NULL CONSTRAINT FK_custom_strategies_user FOREIGN KEY REFERENCES dbo.users(id) ON DELETE CASCADE,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(MAX) NOT NULL CONSTRAINT DF_cs_desc DEFAULT '',
        symbol_default NVARCHAR(50) NOT NULL CONSTRAINT DF_cs_symbol DEFAULT 'RELIANCE',
        code NVARCHAR(MAX) NOT NULL,
        is_active BIT NOT NULL CONSTRAINT DF_cs_active DEFAULT 1,
        last_result_json NVARCHAR(MAX) NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_cs_created_at DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NOT NULL CONSTRAINT DF_cs_updated_at DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- Performance Indexes
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_paper_trades_user_closed' AND object_id = OBJECT_ID('dbo.paper_trades'))
BEGIN
    CREATE INDEX IX_paper_trades_user_closed ON dbo.paper_trades(user_id, closed_at DESC);
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_paper_positions_user' AND object_id = OBJECT_ID('dbo.paper_positions'))
BEGIN
    CREATE INDEX IX_paper_positions_user ON dbo.paper_positions(user_id, id DESC);
END;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_decision_logs_user_created' AND object_id = OBJECT_ID('dbo.decision_logs'))
BEGIN
    CREATE INDEX IX_decision_logs_user_created ON dbo.decision_logs(user_id, created_at DESC);
END;
GO

PRINT 'arthapaper-msssql: Complete Microsoft SQL Server database schema verified.';
GO
