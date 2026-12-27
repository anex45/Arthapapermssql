import fs from 'fs';
import path from 'path';
import { tradingDal } from '../dal/trading.dal.ts';
import { workspaceDal } from '../dal/workspace.dal.ts';
import { NSE_UNIVERSE, findInstrument } from '../instruments.ts';
import {
  PAPER_TRADING_ONLY,
  broadcast,
  getLatestPrice,
  getTodayNetStats,
  getVisibleCandlesMap,
} from '../paperEngine.ts';
import { runPythonJson } from '../pythonRunner.ts';
import { buildProjectSourceZip } from '../sourceArchive.ts';
import { getTelegramStatus } from '../telegramService.ts';
import { getUpstoxStatus } from '../upstoxService.ts';
import {
  AlertCondition,
  ExitReason,
  ExportArtifactKind,
  NavTab,
  ReportCsvKind,
  TradeDirection,
  VALID_ALERT_CONDITIONS,
} from '../../shared/enums.ts';

const ALLOWED_CONDITIONS = new Set<string>(VALID_ALERT_CONDITIONS);
const ALLOWED_ROOT_DOCS = new Set(['HOW_TO_RUN.md', 'ARCHITECTURE.md']);
const ALLOWED_EXPORTS: Record<string, { file: string; mime: string }> = {
  [ExportArtifactKind.SCHEMA]: { file: 'mssql_schema.sql', mime: 'application/sql; charset=utf-8' },
  [ExportArtifactKind.EXPORTER]: { file: 'mssql_sync_exporter.py', mime: 'text/x-python; charset=utf-8' },
};

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}

export class WorkspaceBll {
  async getCoachReport(userId: number) {
    const [cfg, stats, trades, runsCount, upstox, telegram] = await Promise.all([
      tradingDal.getRiskConfig(userId),
      getTodayNetStats(userId),
      tradingDal.listTradesByUser(userId, undefined, true),
      tradingDal.countStrategyRunsByUser(userId),
      getUpstoxStatus(),
      getTelegramStatus(),
    ]);

    const totalTrades = trades.length;
    const ruleExits = trades.filter((t) =>
      [
        ExitReason.TARGET_HIT,
        ExitReason.TRAILING_SL,
        ExitReason.STOP_LOSS,
        ExitReason.MIS_SQUAREOFF_1515,
      ].includes(String(t.exit_reason) as ExitReason)
    ).length;
    const manualPanicExits = trades.filter((t) => String(t.exit_reason) === ExitReason.MANUAL_EXIT).length;
    const grossAbs = trades.reduce((acc, t) => acc + Math.abs(Number(t.gross_pnl || 0)), 0);
    const chargeSum = trades.reduce((acc, t) => acc + Number(t.total_charges || 0), 0);
    const chargeDragPct = grossAbs > 0 ? Math.round((chargeSum / grossAbs) * 1000) / 10 : 0;

    let discipline = 50;
    if (totalTrades > 0) {
      const slRespect = (ruleExits / totalTrades) * 35;
      const feeEfficiency = chargeDragPct < 25 ? 25 : chargeDragPct < 45 ? 15 : 5;
      const expectancyPts = stats.realized_net > 0 ? 25 : stats.realized_net > -100 ? 15 : 5;
      const riskSetup = (cfg.trailing_stop_enabled ? 8 : 0) + (cfg.regime_filter_enabled ? 7 : 0);
      discipline = Math.min(100, Math.round(slRespect + feeEfficiency + expectancyPts + riskSetup));
    } else {
      discipline =
        (cfg.trailing_stop_enabled ? 20 : 0) +
        (cfg.regime_filter_enabled ? 20 : 0) +
        (cfg.daily_goal_lock_enabled ? 20 : 0);
    }

    const notes: Array<{ type: 'good' | 'warn' | 'tip'; title: string; body: string }> = [];
    if (totalTrades === 0) {
      notes.push({
        type: 'tip',
        title: 'Start with a Replay Practice Day',
        body: 'Open Live & Replay or Daily Goal Trader, run a full session to log trades, and then check back here for automated mistake analysis and fee-drag coaching.',
      });
    } else {
      if (manualPanicExits > 0) {
        notes.push({
          type: 'warn',
          title: `${manualPanicExits} Manual Early Exit(s)`,
          body: 'Letting your bracket Stop-Loss, Breakeven Lock, or Target play out usually outperforms emotional mid-trade exits.',
        });
      } else {
        notes.push({
          type: 'good',
          title: 'Consistent Bracket Execution',
          body: 'All closed trades exited via rule-based Target, Stop-Loss, Trailing SL, or 3:15 PM MIS square-off.',
        });
      }
      if (chargeDragPct > 35) {
        notes.push({
          type: 'warn',
          title: `High Fee Drag (${chargeDragPct}% of gross movement)`,
          body: 'Smaller targets or overtrading magnify NSE brokerage + STT + slippage. Try requiring 3+ confirming signals or slightly larger per-trade targets.',
        });
      } else {
        notes.push({
          type: 'good',
          title: `Controlled Charge Drag (${chargeDragPct}%)`,
          body: 'Your trade sizing and target distance leave healthy net take-home margin after statutory charges.',
        });
      }
    }
    if (runsCount === 0) {
      notes.push({
        type: 'tip',
        title: 'Run the Strategy Arena',
        body: 'Compare VWAP, ORB, EMA 9/21, and RSI individually against the Combined Confluence engine to see why multi-strategy confirmation reduces false breakouts.',
      });
    }

    const checklist = [
      { id: 'backtest', label: 'Run at least 1 backtest or Strategy Arena comparison', done: runsCount >= 1, detail: `${runsCount} run(s) logged` },
      { id: 'trades', label: 'Complete 5+ paper trades with exact NSE fees', done: totalTrades >= 5, detail: `${totalTrades} / 5 trades` },
      { id: 'positive', label: 'Achieve positive cumulative Net P&L after fees', done: totalTrades > 0 && stats.realized_net > 0, detail: `₹${stats.realized_net.toFixed(2)} net` },
      { id: 'guards', label: 'Enable Trailing SL, Regime Filter & Daily Goal Lock', done: cfg.trailing_stop_enabled && cfg.regime_filter_enabled && cfg.daily_goal_lock_enabled, detail: 'Risk automation' },
      { id: 'upstox', label: 'Verify active Upstox market-data token', done: upstox.has_token && !upstox.token_expired, detail: upstox.has_token ? (upstox.token_expired ? 'Token expired' : 'Connected') : 'Not configured' },
      { id: 'telegram', label: 'Configure Telegram alerts & two-way commands', done: telegram.configured, detail: telegram.configured ? 'Configured' : 'Not configured' },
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
        upstox_access_token_set: Boolean(process.env.UPSTOX_ACCESS_TOKEN),
        telegram_bot_token_set: Boolean(process.env.TELEGRAM_BOT_TOKEN),
        telegram_chat_id_set: Boolean(process.env.TELEGRAM_CHAT_ID),
        mssql_connection_string_set: Boolean(process.env.MSSQL_CONNECTION_STRING),
        paper_trading_only: PAPER_TRADING_ONLY,
      },
    };
  }

  async getPortfolioAnalytics(userId: number) {
    const [cfg, positions, trades, stats] = await Promise.all([
      tradingDal.getRiskConfig(userId),
      tradingDal.listPositionsByUser(userId),
      tradingDal.listTradesByUser(userId),
      getTodayNetStats(userId),
    ]);
    const visible = getVisibleCandlesMap();

    const analytics = await runPythonJson<Record<string, unknown>>('portfolio_analytics.py', {
      leverage: cfg.leverage,
      positions,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    });

    const sectorMap = new Map<
      string,
      { sector: string; open_notional: number; open_margin: number; open_count: number; realized_net: number; trades_count: number }
    >();
    for (const p of positions) {
      const sec = String(p.sector || 'NSE');
      const cur = sectorMap.get(sec) || { sector: sec, open_notional: 0, open_margin: 0, open_count: 0, realized_net: 0, trades_count: 0 };
      const notional = Number(p.entry_price) * Number(p.qty);
      cur.open_notional += notional;
      cur.open_margin += notional / Math.max(1, Number(p.leverage || 1));
      cur.open_count += 1;
      sectorMap.set(sec, cur);
    }
    const stratMap = new Map<string, { strategy: string; trades: number; wins: number; gross: number; charges: number; net: number }>();
    for (const t of trades) {
      const sec = String(t.sector || 'NSE');
      const cur = sectorMap.get(sec) || { sector: sec, open_notional: 0, open_margin: 0, open_count: 0, realized_net: 0, trades_count: 0 };
      cur.realized_net += Number(t.net_pnl || 0);
      cur.trades_count += 1;
      sectorMap.set(sec, cur);

      const stag = String(t.strategy_tag || 'Manual');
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
        realized_net: Math.round(s.realized_net * 100) / 100,
      })),
      strategy_attribution: Array.from(stratMap.values()).map((st) => ({
        ...st,
        win_rate: st.trades ? Math.round((st.wins / st.trades) * 1000) / 10 : 0,
        gross: Math.round(st.gross * 100) / 100,
        charges: Math.round(st.charges * 100) / 100,
        net: Math.round(st.net * 100) / 100,
      })),
      config: cfg,
      stats,
    };
  }

  async listAlerts(userId: number) {
    return {
      alerts: await workspaceDal.listAlertsByUser(userId),
      universe: NSE_UNIVERSE.map((i) => ({ symbol: i.symbol, ltp: getLatestPrice(i.symbol) })),
    };
  }

  async createAlert(userId: number, symbolRaw: string, condRaw: string, threshold: number, noteRaw: string) {
    const symbol = symbolRaw.toUpperCase();
    if (!findInstrument(symbol)) return { status: 400 as const, body: { error: `Unknown symbol: ${symbol}` } };
    const conditionType = condRaw || AlertCondition.PRICE_ABOVE;
    if (!ALLOWED_CONDITIONS.has(conditionType)) {
      return { status: 400 as const, body: { error: 'Invalid alert condition.' } };
    }
    const alert = await workspaceDal.createAlert({
      userId,
      symbol,
      conditionType,
      threshold,
      note: noteRaw.slice(0, 180),
    });
    broadcast('alerts_updated', { action: 'create', id: alert.id });
    return { status: 200 as const, body: { alert } };
  }

  async updateAlert(userId: number, id: number, active?: boolean, reset = false) {
    const existing = await workspaceDal.findAlert(id, userId);
    if (!existing) return null;
    const nextActive = active !== undefined ? active : existing.active;
    const alert = await workspaceDal.updateAlert(id, userId, nextActive, reset);
    broadcast('alerts_updated', { action: 'update', id });
    return { alert };
  }

  async deleteAlert(userId: number, id: number) {
    await workspaceDal.deleteAlert(id, userId);
    broadcast('alerts_updated', { action: 'delete', id });
    return { ok: true };
  }

  async getReportsSummary(userId: number) {
    const [trades, runs, decisionsCount, alertsCount, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId),
      tradingDal.listStrategyRuns(userId, 40),
      tradingDal.countDecisionsByUser(userId),
      workspaceDal.countAlertsByUser(userId),
      tradingDal.getRiskConfig(userId),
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
        net: acc.net + Number(t.net_pnl || 0),
      }),
      { gross: 0, brokerage: 0, stt: 0, exchange_txn: 0, sebi: 0, stamp_duty: 0, gst: 0, slippage: 0, total_charges: 0, net: 0 }
    );

    return {
      counts: {
        trades: trades.length,
        strategy_runs: runs.length,
        decisions: decisionsCount,
        alerts: alertsCount,
      },
      totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(Number(v) * 100) / 100])),
      runs,
      config: cfg,
    };
  }

  async buildCsvReport(userId: number, kind: string): Promise<{ filename: string; csv: string } | null> {
    const filename = `arthapaper_${kind}.csv`;
    if (kind === ReportCsvKind.TRADES) {
      const rows = (await tradingDal.listTradesByUser(userId, undefined, true)) as Array<Record<string, unknown>>;
      const headers = [
        'id', 'symbol', 'sector', 'direction', 'qty', 'leverage', 'mode', 'entry_price', 'exit_price',
        'stop_loss', 'target_price', 'gross_pnl', 'brokerage', 'stt', 'exchange_txn', 'sebi', 'stamp_duty',
        'gst', 'slippage', 'total_charges', 'net_pnl', 'mfe', 'mae', 'exit_reason', 'strategy_tag',
        'opened_at', 'closed_at',
      ];
      return { filename, csv: [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\n') };
    }
    if (kind === ReportCsvKind.DECISIONS) {
      const rows = (await tradingDal.listDecisionsByUser(userId, 2000, true)) as Array<Record<string, unknown>>;
      const headers = ['id', 'event_type', 'symbol', 'price', 'mode', 'reasoning', 'created_at'];
      return { filename, csv: [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\n') };
    }
    if (kind === ReportCsvKind.STRATEGY_RUNS) {
      const rows = (await tradingDal.listStrategyRuns(userId, 500, true)) as Array<Record<string, unknown>>;
      const headers = ['id', 'run_type', 'symbol', 'params_json', 'summary_json', 'created_at'];
      return { filename, csv: [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\n') };
    }
    if (kind === ReportCsvKind.TAX_SUMMARY) {
      const rows = (await tradingDal.listTradesByUser(userId)) as Array<Record<string, unknown>>;
      const sum = (k: string) => rows.reduce((a, r) => a + Number(r[k] || 0), 0).toFixed(2);
      const csv = [
        'component,amount_inr',
        `Gross PnL,${sum('gross_pnl')}`,
        `Brokerage,${sum('brokerage')}`,
        `STT,${sum('stt')}`,
        `NSE Exchange Turnover,${sum('exchange_txn')}`,
        `SEBI Fees,${sum('sebi')}`,
        `Stamp Duty,${sum('stamp_duty')}`,
        `GST,${sum('gst')}`,
        `Simulated Slippage,${sum('slippage')}`,
        `Total Charges,${sum('total_charges')}`,
        `Net Realized PnL,${sum('net_pnl')}`,
      ].join('\n');
      return { filename, csv };
    }
    return null;
  }

  async getChallenges(userId: number) {
    const [trades, runs, decisions, alertsCount, stats, cfg] = await Promise.all([
      tradingDal.listTradesByUser(userId, undefined, true),
      tradingDal.listRawStrategyRuns(userId, 200),
      tradingDal.listDecisionEventSummaries(userId),
      workspaceDal.countAlertsByUser(userId),
      getTodayNetStats(userId),
      tradingDal.getRiskConfig(userId),
    ]);

    const noManualPanic = trades.length > 0 && trades.every((t) => t.exit_reason !== ExitReason.MANUAL_EXIT);
    const shortWin = trades.some((t) => t.direction === TradeDirection.SHORT && Number(t.net_pnl) > 0);
    const goalLocked = decisions.some((d) => d.eventType === 'DAILY_GOAL_LOCK');
    const chopLoaded = decisions.some((d) => d.reasoning.toLowerCase().includes('choppy'));
    const optimizerRun = runs.some((r) => r.runType === 'optimize');
    const lowRuinFound = runs.some((r) => {
      const s = (r.summaryJson ?? {}) as { prob_ruin?: number };
      return typeof s.prob_ruin === 'number' && s.prob_ruin <= 5;
    });

    const userDailyGoal = Math.max(1, Number(cfg.daily_profit_goal || 100));
    const challenges = [
      {
        id: 'first_net_100',
        title: `Disciplined ₹${userDailyGoal.toLocaleString('en-IN')} Net Goal Day`,
        tier: 'Foundation',
        description: `Reach your configured ₹${userDailyGoal.toLocaleString('en-IN')} realized net profit target after all NSE intraday taxes and slippage with zero manual early exits.`,
        completed: stats.realized_net >= userDailyGoal && noManualPanic,
        progress: `₹${stats.realized_net.toFixed(2)} / ₹${userDailyGoal.toFixed(2)}${noManualPanic ? ' · clean exits' : ''}`,
        action_tab: NavTab.GOAL_TRADER,
        action_label: 'Open Auto Trader',
      },
      {
        id: 'goal_lock_triggered',
        title: 'Respect the Daily Goal Lock',
        tier: 'Discipline',
        description: 'Trigger the automated Daily Goal Lock at least once to prove you can stop trading while ahead.',
        completed: goalLocked,
        progress: goalLocked ? 'Goal Lock achieved' : 'Awaiting lock trigger',
        action_tab: NavTab.RISK,
        action_label: 'Check Risk Rules',
      },
      {
        id: 'beat_chop',
        title: 'Navigate a Choppy Sideways Day',
        tier: 'Regime Control',
        description: 'Load the Choppy Sideways Day replay snapshot to observe how the ADX regime filter protects breakouts.',
        completed: chopLoaded,
        progress: chopLoaded ? 'Choppy session tested' : 'Load Choppy replay',
        action_tab: NavTab.TERMINAL,
        action_label: 'Open Replay',
      },
      {
        id: 'short_mastery',
        title: 'Profitable Intraday Short',
        tier: 'Execution',
        description: 'Execute and close a profitable SHORT paper trade using exact NSE sell-first charges.',
        completed: shortWin,
        progress: shortWin ? 'Short trade mastered' : '0 profitable shorts',
        action_tab: NavTab.TERMINAL,
        action_label: 'Trade Bear Setup',
      },
      {
        id: 'alert_sentinel',
        title: 'Automate Market Surveillance',
        tier: 'Operations',
        description: 'Create at least one persistent Price or VWAP Crossover alert routed to Telegram & decision log.',
        completed: alertsCount >= 1,
        progress: `${alertsCount} alert(s) configured`,
        action_tab: NavTab.ALERTS,
        action_label: 'Create Alert',
      },
      {
        id: 'mc_survivor',
        title: 'Monte Carlo Survivor (<5% Ruin)',
        tier: 'Quant Lab',
        description: 'Run the Python Parameter Optimizer & Monte Carlo stress test and confirm a strategy with ≤5% ruin probability.',
        completed: optimizerRun && lowRuinFound,
        progress: optimizerRun ? (lowRuinFound ? 'Low-ruin set verified' : 'High ruin — tune params') : 'Run Optimizer',
        action_tab: NavTab.STRATEGY_LAB,
        action_label: 'Open Strategy Lab',
      },
    ];

    const completedCount = challenges.filter((c) => c.completed).length;
    return {
      completed_count: completedCount,
      total_count: challenges.length,
      completion_pct: Math.round((completedCount / challenges.length) * 100),
      challenges,
    };
  }

  getSourceArchive() {
    return buildProjectSourceZip(process.cwd());
  }

  getDocumentationFile(docName: string): { content: string } | null {
    if (!ALLOWED_ROOT_DOCS.has(docName)) return null;
    const rootDir = path.resolve(process.cwd());
    const fullPath = path.resolve(rootDir, docName);
    if (!fullPath.startsWith(rootDir + path.sep) || !fs.existsSync(fullPath)) return null;
    return { content: fs.readFileSync(fullPath, 'utf8') };
  }

  getPythonExportFile(kind: string): { filename: string; mime: string; content: string } | null {
    const entry = ALLOWED_EXPORTS[kind];
    if (!entry) return null;
    const baseDir = path.resolve(process.cwd(), 'python');
    const fullPath = path.resolve(baseDir, entry.file);
    if (!fullPath.startsWith(baseDir + path.sep) || !fs.existsSync(fullPath)) return null;
    return { filename: entry.file, mime: entry.mime, content: fs.readFileSync(fullPath, 'utf8') };
  }

  async listWatchlists(userId: number) {
    const rows = await workspaceDal.listWatchlists(userId);
    return {
      watchlists: rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description || '',
        symbols: Array.isArray(r.symbolsJson) ? r.symbolsJson : [],
        created_at: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
        updated_at: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
      })),
    };
  }

  async createWatchlist(userId: number, nameRaw: string, descRaw: string, symbolsRaw: unknown[]) {
    const name = nameRaw.trim().slice(0, 60);
    if (!name) return null;
    const description = descRaw.trim().slice(0, 160);
    const symbols = Array.from(
      new Set<string>(symbolsRaw.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s))))
    );
    const inserted = await workspaceDal.createWatchlist(userId, name, description, symbols);
    return {
      id: inserted.id,
      name: inserted.name,
      description: inserted.description,
      symbols: inserted.symbolsJson,
      created_at: inserted.createdAt.toISOString(),
      updated_at: inserted.updatedAt.toISOString(),
    };
  }

  async updateWatchlist(userId: number, id: number, b: Record<string, unknown>) {
    const existing = await workspaceDal.findWatchlist(id, userId);
    if (!existing) return null;
    const name = String(b.name ?? existing.name).trim().slice(0, 60);
    const description = String(b.description ?? existing.description).trim().slice(0, 160);
    const symbols = Array.isArray(b.symbols)
      ? Array.from(new Set<string>(b.symbols.map((s) => String(s).toUpperCase()).filter((s) => Boolean(findInstrument(s)))))
      : existing.symbolsJson;
    const now = await workspaceDal.updateWatchlist(id, userId, name, description, symbols);
    return { id, name, description, symbols, updated_at: now.toISOString() };
  }

  async deleteWatchlist(userId: number, id: number) {
    await workspaceDal.deleteWatchlist(id, userId);
    return { ok: true };
  }

  async runScreener(userId: number) {
    const cfg = await tradingDal.getRiskConfig(userId);
    const visible = getVisibleCandlesMap();
    return runPythonJson<{ overall_regime: string; stocks: Array<Record<string, unknown>> }>('intraday_scanner.py', {
      strategy_weights: cfg.strategy_weights,
      instruments: NSE_UNIVERSE.map((i) => ({
        symbol: i.symbol,
        name: i.name,
        sector: i.sector,
        candles: visible[i.symbol] || [],
      })),
    });
  }

  async listPlaybookNotes(userId: number) {
    return { notes: await workspaceDal.listPlaybookNotes(userId) };
  }

  async createPlaybookNote(userId: number, b: Record<string, unknown>) {
    const title = String(b.title || '').trim().slice(0, 120);
    const category = String(b.category || 'Setup').trim().slice(0, 30);
    const symbol = String(b.symbol || '').trim().toUpperCase().slice(0, 20);
    const content = String(b.content || '').trim().slice(0, 4000);
    if (!title || !content) return null;
    return workspaceDal.createPlaybookNote(userId, title, category, symbol, content);
  }

  async updatePlaybookNote(userId: number, id: number, b: Record<string, unknown>) {
    const existing = await workspaceDal.findPlaybookNote(id, userId);
    if (!existing) return null;
    const title = String(b.title ?? existing.title).trim().slice(0, 120);
    const category = String(b.category ?? existing.category).trim().slice(0, 30);
    const symbol = String(b.symbol ?? existing.symbol).trim().toUpperCase().slice(0, 20);
    const content = String(b.content ?? existing.content).trim().slice(0, 4000);
    return workspaceDal.updatePlaybookNote(id, userId, title, category, symbol, content);
  }

  async deletePlaybookNote(userId: number, id: number) {
    await workspaceDal.deletePlaybookNote(id, userId);
    return { ok: true };
  }

  async listRoutines(userId: number) {
    return { routines: await workspaceDal.listRoutines(userId) };
  }

  async createRoutine(userId: number, b: Record<string, unknown>) {
    const phase = String(b.phase || 'Pre-Market').trim().slice(0, 30);
    const title = String(b.title || '').trim().slice(0, 120);
    const detail = String(b.detail || '').trim().slice(0, 300);
    if (!title) return null;
    return workspaceDal.createRoutine(userId, phase, title, detail);
  }

  async updateRoutine(userId: number, id: number, completed: boolean) {
    return workspaceDal.updateRoutineCompleted(id, userId, completed);
  }

  async deleteRoutine(userId: number, id: number) {
    await workspaceDal.deleteRoutine(id, userId);
    return { ok: true };
  }

  async resetRoutines(userId: number) {
    return { routines: await workspaceDal.resetRoutines(userId) };
  }
}

export const workspaceBll = new WorkspaceBll();
