import { getUserIntegrationsMasked, type PublicAuthUser } from '../auth.ts';
import { tradingDal } from '../dal/trading.dal.ts';
import { getDbDisplayPath } from '../db.ts';
import { isMssqlConnected } from '../../src/db/index.ts';
import { NSE_UNIVERSE, REPLAY_SCENARIOS } from '../instruments.ts';
import {
  PAPER_TRADING_ONLY,
  getLiveFeedStatus,
  getReplayState,
  getTodayNetStats,
  getVisibleCandles,
} from '../paperEngine.ts';
import { getTelegramStatus } from '../telegramService.ts';
import { getUpstoxStatus } from '../upstoxService.ts';
import { TradeDirection, TradeMode, UserRole } from '../../shared/enums.ts';

export class SystemBll {
  getHealth() {
    return {
      ok: true,
      paper_trading_only: PAPER_TRADING_ONLY,
      db_engine: isMssqlConnected() ? 'mssql' : 'in_memory_fallback',
    };
  }

  async getSystemDefaults(u: PublicAuthUser) {
    const isOwner = u.role === UserRole.OWNER;
    const [integ, upstox, tg] = await Promise.all([
      getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked),
      isOwner ? getUpstoxStatus() : Promise.resolve(null),
      isOwner ? getTelegramStatus() : Promise.resolve(null),
    ]);
    const dbPath = getDbDisplayPath();
    return {
      paper_trading_only: PAPER_TRADING_ONLY,
      db_path: dbPath,
      defaults: [
        { key: 'CAPITAL_PER_STOCK', value: String(Number(process.env.CAPITAL_PER_STOCK) || 10000), source: process.env.CAPITAL_PER_STOCK ? 'env' : 'default', note: 'Capital allocation ceiling per trade plan' },
        { key: 'NET_TARGET_PER_TRADE', value: String(Number(process.env.NET_TARGET_PER_TRADE) || 100), source: process.env.NET_TARGET_PER_TRADE ? 'env' : 'default', note: 'Default daily net profit target after NSE charges' },
        { key: 'MAX_OPEN_POSITIONS', value: String(Math.max(1, Math.min(3, Number(process.env.MAX_OPEN_POSITIONS) || 3))), source: process.env.MAX_OPEN_POSITIONS ? 'env' : 'default', note: 'Concurrent simulated intraday positions cap' },
        { key: 'PAPER_SLIPPAGE_BPS', value: String(Number(process.env.PAPER_SLIPPAGE_BPS) || 5), source: process.env.PAPER_SLIPPAGE_BPS ? 'env' : 'default', note: 'Conservative execution slippage per side (bps)' },
        { key: 'DATABASE_ENGINE', value: dbPath, source: isMssqlConnected() ? 'mssql' : 'fallback', note: isMssqlConnected() ? 'Connected to Microsoft SQL Server (parameterized T-SQL)' : 'In-memory preview mode (connect MSSQL locally via MSSQL_CONNECTION_STRING)' },
        { key: 'PAPER_TRADING_ONLY', value: 'true', source: 'locked', note: 'Hard-locked safety guardrail — live broker orders disabled' },
      ],
      secrets: [
        { key: 'UPSTOX_ACCESS_TOKEN', configured: isOwner ? Boolean(process.env.UPSTOX_ACCESS_TOKEN || upstox?.has_token) : integ.has_upstox_token, required: false, note: 'Use Upstox v3 Auto-Generate or save your own encrypted token in Integrations' },
        { key: 'TELEGRAM_BOT_TOKEN', configured: isOwner ? Boolean(process.env.TELEGRAM_BOT_TOKEN || tg?.has_bot_token) : integ.has_telegram, required: false, note: 'Enables outbound alerts & two-way bot commands' },
        { key: 'TELEGRAM_CHAT_ID', configured: isOwner ? Boolean(process.env.TELEGRAM_CHAT_ID || tg?.configured) : integ.has_telegram, required: false, note: 'Owner Telegram chat ID authorized for commands' },
        { key: 'MSSQL_CONNECTION_STRING', configured: isOwner ? Boolean(process.env.MSSQL_CONNECTION_STRING || integ.has_mssql) : integ.has_mssql, required: true, note: 'Primary Microsoft SQL Server connection string (uses in-memory fallback if unreachable)' },
      ],
    };
  }

  async getOverview(u: PublicAuthUser) {
    const isOwner = u.role === UserRole.OWNER;
    const [cfg, stats, positions, recentDecisions, allTrades, customStratRows, integ, ownerUpstox, ownerTg] = await Promise.all([
      tradingDal.getRiskConfig(u.id),
      getTodayNetStats(u.id),
      tradingDal.listPositionsByUser(u.id),
      tradingDal.listDecisionsByUser(u.id, 20),
      tradingDal.listTradeModeSummaries(u.id),
      tradingDal.listCustomStrategies(u.id),
      isOwner ? Promise.resolve(null) : getUserIntegrationsMasked(u.id, u.role, u.replay_unlocked),
      isOwner ? getUpstoxStatus() : Promise.resolve(null),
      isOwner ? getTelegramStatus() : Promise.resolve(null),
    ]);

    const computeModeSummary = (targetMode: TradeMode) => {
      const modeTrades = allTrades.filter((t) => (t.mode === TradeMode.LIVE ? TradeMode.LIVE : TradeMode.REPLAY) === targetMode);
      const modePos = positions.filter((p) => (p.mode === TradeMode.LIVE ? TradeMode.LIVE : TradeMode.REPLAY) === targetMode);
      const realizedNet = modeTrades.reduce((a, t) => a + Number(t.netPnl || 0), 0);
      const totalCharges = modeTrades.reduce((a, t) => a + Number(t.totalCharges || 0), 0);
      const wins = modeTrades.filter((t) => Number(t.netPnl || 0) > 0).length;
      const unrealized = modePos.reduce((a, p) => {
        const dir = p.direction === TradeDirection.SHORT ? -1 : 1;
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
        win_rate: modeTrades.length ? Math.round((wins / modeTrades.length) * 1000) / 10 : 0,
      };
    };

    const upstoxSummary = isOwner
      ? ownerUpstox!
      : {
          paper_trading_only: true,
          has_token: integ!.has_upstox_token,
          token_masked: integ!.upstox_token_masked,
          has_api_key: integ!.has_upstox_api_key,
          has_api_secret: integ!.has_upstox_api_secret,
          redirect_uri: integ!.upstox_redirect_uri,
          notifier_webhook_url: '/api/upstox/notifier',
          user_id: integ!.upstox_user_id,
          token_exp: integ!.upstox_token_exp,
          token_expired: integ!.upstox_token_expired,
          remaining_minutes: 0,
          last_status: integ!.has_upstox_token ? 'saved_encrypted' : 'not_configured',
          last_checked: integ!.updated_at,
        };

    return {
      paper_trading_only: PAPER_TRADING_ONLY,
      db_path: getDbDisplayPath(),
      config: cfg,
      stats,
      mode_stats: {
        replay: computeModeSummary(TradeMode.REPLAY),
        live: computeModeSummary(TradeMode.LIVE),
      },
      replay: getReplayState(),
      scenarios: REPLAY_SCENARIOS,
      universe: NSE_UNIVERSE.map((i) => {
        const vc = getVisibleCandles(i.symbol);
        const open = vc.length ? vc[0].open : i.base_price;
        const ltp = vc.length ? vc[vc.length - 1].close : i.base_price;
        const changePct = open > 0 ? Math.round(((ltp - open) / open) * 10000) / 100 : 0;
        return { ...i, ltp, change_pct: changePct };
      }),
      positions,
      recent_decisions: recentDecisions,
      upstox: upstoxSummary,
      live_feed: getLiveFeedStatus(),
      telegram: isOwner
        ? { configured: ownerTg!.configured, polling_active: ownerTg!.polling_active }
        : { configured: integ!.has_telegram, polling_active: false },
      custom_strategies: customStratRows.map((cs) => ({
        id: cs.id,
        name: cs.name,
        description: cs.description,
        symbol_default: cs.symbolDefault,
        is_active: cs.isActive,
        last_result: cs.lastResultJson ?? null,
      })),
    };
  }
}

export const systemBll = new SystemBll();
