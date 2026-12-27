// server.ts
import "dotenv/config";
import express from "express";
import fs2 from "fs";
import path3 from "path";

// server/db.ts
import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
var WORKSPACE_ROOT = path.resolve(process.cwd());
var rawDbPath = process.env.DB_PATH || "data/trades.sqlite3";
var resolvedDbPath = path.resolve(WORKSPACE_ROOT, rawDbPath);
var safeDbPath = resolvedDbPath.startsWith(WORKSPACE_ROOT + path.sep) ? resolvedDbPath : path.resolve(WORKSPACE_ROOT, "data", "trades.sqlite3");
fs.mkdirSync(path.dirname(safeDbPath), { recursive: true });
var db = new DatabaseSync(safeDbPath);
var DB_DISPLAY_PATH = path.relative(WORKSPACE_ROOT, safeDbPath);
function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS risk_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      capital_per_stock REAL NOT NULL DEFAULT 10000,
      net_target_per_trade REAL NOT NULL DEFAULT 100,
      daily_profit_goal REAL NOT NULL DEFAULT 100,
      daily_max_loss REAL NOT NULL DEFAULT 250,
      max_open_positions INTEGER NOT NULL DEFAULT 3,
      paper_slippage_bps REAL NOT NULL DEFAULT 5,
      max_consecutive_losses INTEGER NOT NULL DEFAULT 2,
      sector_cap INTEGER NOT NULL DEFAULT 2,
      leverage REAL NOT NULL DEFAULT 5,
      risk_tier TEXT NOT NULL DEFAULT 'balanced',
      adx_min_threshold REAL NOT NULL DEFAULT 20,
      daily_goal_lock_enabled INTEGER NOT NULL DEFAULT 1,
      trailing_stop_enabled INTEGER NOT NULL DEFAULT 1,
      regime_filter_enabled INTEGER NOT NULL DEFAULT 1,
      kill_switch_active INTEGER NOT NULL DEFAULT 0,
      kill_switch_reason TEXT NOT NULL DEFAULT '',
      daily_goal_locked INTEGER NOT NULL DEFAULT 0,
      auto_trader_active INTEGER NOT NULL DEFAULT 0,
      auto_trader_mode TEXT NOT NULL DEFAULT 'replay',
      active_plan_json TEXT NOT NULL DEFAULT '',
      strategy_weights_json TEXT NOT NULL DEFAULT '{"vwap":1,"orb":1,"ema":1,"rsi":0.9,"rvol":0.85,"mean_reversion":0.5}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS paper_positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      sector TEXT NOT NULL DEFAULT 'NSE',
      direction TEXT NOT NULL,
      qty INTEGER NOT NULL,
      leverage REAL NOT NULL DEFAULT 5,
      mode TEXT NOT NULL DEFAULT 'replay',
      entry_price REAL NOT NULL,
      current_price REAL NOT NULL,
      stop_loss REAL NOT NULL,
      initial_stop_loss REAL NOT NULL,
      target_price REAL NOT NULL,
      trailing_trigger REAL NOT NULL,
      trailing_active INTEGER NOT NULL DEFAULT 0,
      breakeven_locked INTEGER NOT NULL DEFAULT 0,
      mfe REAL NOT NULL DEFAULT 0,
      mae REAL NOT NULL DEFAULT 0,
      strategy_tag TEXT NOT NULL DEFAULT 'Manual',
      rationale TEXT NOT NULL DEFAULT '',
      opened_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS paper_trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      sector TEXT NOT NULL DEFAULT 'NSE',
      direction TEXT NOT NULL,
      qty INTEGER NOT NULL,
      leverage REAL NOT NULL DEFAULT 5,
      mode TEXT NOT NULL DEFAULT 'replay',
      entry_price REAL NOT NULL,
      exit_price REAL NOT NULL,
      stop_loss REAL NOT NULL,
      target_price REAL NOT NULL,
      gross_pnl REAL NOT NULL,
      total_charges REAL NOT NULL,
      brokerage REAL NOT NULL,
      stt REAL NOT NULL,
      exchange_txn REAL NOT NULL,
      sebi REAL NOT NULL,
      stamp_duty REAL NOT NULL,
      gst REAL NOT NULL,
      slippage REAL NOT NULL,
      net_pnl REAL NOT NULL,
      mfe REAL NOT NULL DEFAULT 0,
      mae REAL NOT NULL DEFAULT 0,
      exit_reason TEXT NOT NULL,
      strategy_tag TEXT NOT NULL DEFAULT 'Manual',
      rationale TEXT NOT NULL DEFAULT '',
      opened_at TEXT NOT NULL,
      closed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS decision_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      symbol TEXT NOT NULL DEFAULT '',
      price REAL,
      reasoning TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'replay',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS strategy_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_type TEXT NOT NULL,
      symbol TEXT NOT NULL,
      params_json TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS telegram_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      direction TEXT NOT NULL,
      command_or_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integration_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      upstox_user_id TEXT NOT NULL DEFAULT '',
      upstox_token_masked TEXT NOT NULL DEFAULT '',
      upstox_token_exp TEXT NOT NULL DEFAULT '',
      upstox_last_status TEXT NOT NULL DEFAULT 'unverified',
      upstox_last_checked TEXT NOT NULL DEFAULT '',
      upstox_pending_oauth_state TEXT NOT NULL DEFAULT '',
      telegram_last_update_id INTEGER NOT NULL DEFAULT 0,
      telegram_polling_active INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS price_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      condition_type TEXT NOT NULL,
      threshold REAL NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      triggered INTEGER NOT NULL DEFAULT 0,
      triggered_at TEXT NOT NULL DEFAULT '',
      triggered_price REAL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trade_tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trade_id INTEGER NOT NULL,
      tag TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const cap = Number(process.env.CAPITAL_PER_STOCK) || 1e4;
  const target = Number(process.env.NET_TARGET_PER_TRADE) || 100;
  const maxOpen = Math.max(1, Math.min(3, Number(process.env.MAX_OPEN_POSITIONS) || 3));
  const slip = Number(process.env.PAPER_SLIPPAGE_BPS) || 5;
  db.prepare(`
    INSERT OR IGNORE INTO risk_config (
      id, capital_per_stock, net_target_per_trade, daily_profit_goal,
      max_open_positions, paper_slippage_bps, updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?)
  `).run(cap, target, target, maxOpen, slip, now);
  db.prepare(`
    INSERT OR IGNORE INTO integration_state (id, updated_at) VALUES (1, ?)
  `).run(now);
}
function getRiskConfig() {
  const row = db.prepare("SELECT * FROM risk_config WHERE id = 1").get();
  return {
    id: Number(row.id ?? 1),
    capital_per_stock: Number(row.capital_per_stock ?? 1e4),
    net_target_per_trade: Number(row.net_target_per_trade ?? 100),
    daily_profit_goal: Number(row.daily_profit_goal ?? 100),
    daily_max_loss: Number(row.daily_max_loss ?? 250),
    max_open_positions: Number(row.max_open_positions ?? 3),
    paper_slippage_bps: Number(row.paper_slippage_bps ?? 5),
    max_consecutive_losses: Number(row.max_consecutive_losses ?? 2),
    sector_cap: Number(row.sector_cap ?? 2),
    leverage: Number(row.leverage ?? 5),
    risk_tier: String(row.risk_tier ?? "balanced"),
    adx_min_threshold: Number(row.adx_min_threshold ?? 20),
    daily_goal_lock_enabled: Boolean(row.daily_goal_lock_enabled),
    trailing_stop_enabled: Boolean(row.trailing_stop_enabled),
    regime_filter_enabled: Boolean(row.regime_filter_enabled),
    kill_switch_active: Boolean(row.kill_switch_active),
    kill_switch_reason: String(row.kill_switch_reason ?? ""),
    daily_goal_locked: Boolean(row.daily_goal_locked),
    auto_trader_active: Boolean(row.auto_trader_active),
    auto_trader_mode: String(row.auto_trader_mode ?? "replay"),
    active_plan_json: String(row.active_plan_json ?? ""),
    strategy_weights_json: String(row.strategy_weights_json ?? "{}"),
    updated_at: String(row.updated_at ?? ""),
    strategy_weights: JSON.parse(String(row.strategy_weights_json || "{}")),
    active_plan: row.active_plan_json ? JSON.parse(String(row.active_plan_json)) : null
  };
}
function logDecision(eventType, symbol, price, reasoning, mode = "replay") {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO decision_log (event_type, symbol, price, reasoning, mode, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(eventType, symbol, price, reasoning, mode, now);
}
function logTelegram(direction, commandOrType, message, status) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO telegram_logs (direction, command_or_type, message, status, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(direction, commandOrType, message.slice(0, 1e3), status, now);
}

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
  { symbol: "ITC", name: "ITC Ltd", sector: "FMCG", instrument_key: "NSE_EQ|INE154A01025", base_price: 478, volatility: 19e-4, avg_volume: 145e3 }
];
var REPLAY_SCENARIOS = [
  { id: "trending_bull", label: "Trending Bull Session", description: "Clean ORB breakout with rising institutional RVOL and steady VWAP support.", session_date: "Replay \xB7 Bull Trend" },
  { id: "breakout_rally", label: "High-Volatility Breakout", description: "Sharp mid-morning expansion favoring momentum RVOL breakouts and trailing stops.", session_date: "Replay \xB7 High Volatility" },
  { id: "trending_bear", label: "Trending Bear Session", description: "Consistent selling below VWAP ideal for testing intraday SHORT strategies.", session_date: "Replay \xB7 Bear Trend" },
  { id: "choppy_range", label: "Choppy Sideways Day", description: "Low-ADX mean-reverting range designed to verify regime filters & kill switches.", session_date: "Replay \xB7 Choppy Range" }
];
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
function generateSessionCandles(inst, scenario = "trending_bull") {
  const rand = seededRandom(hashString(`${inst.symbol}:${scenario}`));
  const bars = 72;
  const candles = [];
  let price = inst.base_price * (0.996 + rand() * 8e-3);
  const tick = (v) => Math.round(v / 0.05) * 0.05;
  const r22 = (v) => Math.round(v * 100) / 100;
  const symbolBias = hashString(inst.symbol) % 7 / 10 - 0.15;
  for (let i = 0; i < bars; i++) {
    const minutes = 9 * 60 + 15 + i * 5;
    const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
    const mm = String(minutes % 60).padStart(2, "0");
    const time = `${hh}:${mm}`;
    let drift = 0;
    let volMult = 1;
    if (scenario === "trending_bull") {
      drift = i < 4 ? 4e-4 : i < 36 ? 55e-5 + symbolBias * 4e-4 : 25e-5;
      volMult = i < 6 ? 1.8 : i >= 4 && i <= 18 ? 1.45 : i >= 54 ? 1.3 : 0.9;
    } else if (scenario === "trending_bear") {
      drift = i < 4 ? -3e-4 : i < 40 ? -55e-5 - Math.abs(symbolBias) * 25e-5 : -2e-4;
      volMult = i < 6 ? 1.9 : i >= 6 && i <= 20 ? 1.5 : 0.95;
    } else if (scenario === "breakout_rally") {
      drift = i < 10 ? i % 2 === 0 ? 3e-4 : -25e-5 : i < 34 ? 95e-5 + symbolBias * 3e-4 : -1e-4;
      volMult = i >= 10 && i <= 26 ? 2.1 : i < 6 ? 1.5 : 0.85;
    } else {
      drift = Math.sin(i * 0.45) * 55e-5;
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
function findInstrument(symbol) {
  return NSE_UNIVERSE.find((i) => i.symbol.toUpperCase() === symbol.toUpperCase());
}

// server/pythonRunner.ts
import { execFile } from "child_process";
import path2 from "path";
var ALLOWED_SCRIPTS = /* @__PURE__ */ new Set([
  "goal_planner.py",
  "intraday_scanner.py",
  "backtest_engine.py",
  "optimizer_montecarlo.py",
  "strategy_arena.py",
  "portfolio_analytics.py"
]);
var PYTHON_DIR = path2.resolve(process.cwd(), "python");
function runPythonJson(scriptName, payload, timeoutMs = 2e4) {
  if (!ALLOWED_SCRIPTS.has(scriptName)) {
    return Promise.reject(new Error(`Disallowed script: ${scriptName}`));
  }
  const scriptPath = path2.resolve(PYTHON_DIR, scriptName);
  if (!scriptPath.startsWith(PYTHON_DIR + path2.sep)) {
    return Promise.reject(new Error("Invalid script path"));
  }
  return new Promise((resolve, reject) => {
    const child = execFile(
      process.platform === 'win32' ? 'python' : 'python3',
      [scriptPath],
      { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 },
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
var runtimeBotToken = process.env.TELEGRAM_BOT_TOKEN || "";
var runtimeChatId = process.env.TELEGRAM_CHAT_ID || "";
var pollTimer = null;
var commandHandler = null;
function maskBotToken(tok) {
  if (!tok || tok.length < 10) return tok ? "\u2022\u2022\u2022\u2022\u2022\u2022" : "";
  return `${tok.slice(0, 6)}\u2022\u2022\u2022\u2022${tok.slice(-4)}`;
}
function setTelegramCommandHandler(fn) {
  commandHandler = fn;
}
function getTelegramStatus() {
  const row = db.prepare("SELECT * FROM integration_state WHERE id = 1").get();
  const logs = db.prepare("SELECT * FROM telegram_logs ORDER BY id DESC LIMIT 30").all();
  return {
    configured: Boolean(runtimeBotToken && runtimeChatId),
    has_bot_token: Boolean(runtimeBotToken),
    bot_token_masked: maskBotToken(runtimeBotToken),
    chat_id_masked: runtimeChatId ? `\u2022\u2022\u2022\u2022${runtimeChatId.slice(-4)}` : "",
    polling_active: Boolean(pollTimer),
    last_update_id: Number(row.telegram_last_update_id || 0),
    logs
  };
}
function updateTelegramConfig(botToken, chatId) {
  if (typeof botToken === "string" && botToken.trim()) {
    runtimeBotToken = botToken.trim();
  }
  if (typeof chatId === "string" && chatId.trim()) {
    runtimeChatId = chatId.trim();
  }
  return getTelegramStatus();
}
async function sendTelegramAlert(text, eventType = "ALERT") {
  if (!runtimeBotToken || !runtimeChatId) {
    logTelegram("OUT", eventType, text, "skipped_not_configured");
    return { ok: false, error: "Telegram bot token or chat ID not configured in server secrets." };
  }
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/sendMessage`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: runtimeChatId,
        text,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(8e3)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.ok) {
      logTelegram("OUT", eventType, text, `error:${data.description || resp.status}`);
      return { ok: false, error: data.description || `HTTP ${resp.status}` };
    }
    logTelegram("OUT", eventType, text, "sent");
    return { ok: true };
  } catch (err) {
    logTelegram("OUT", eventType, text, "network_error");
    return { ok: false, error: err.message };
  }
}
async function pollTelegramOnce() {
  if (!runtimeBotToken || !runtimeChatId || !commandHandler) return 0;
  const row = db.prepare("SELECT telegram_last_update_id FROM integration_state WHERE id = 1").get();
  const offset = Number(row.telegram_last_update_id || 0) + 1;
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/getUpdates?offset=${offset}&timeout=1&limit=10`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6e3) });
    if (!resp.ok) return 0;
    const data = await resp.json();
    if (!data.ok || !Array.isArray(data.result)) return 0;
    let processed = 0;
    for (const upd of data.result) {
      db.prepare("UPDATE integration_state SET telegram_last_update_id = ?, updated_at = ? WHERE id = 1").run(
        upd.update_id,
        (/* @__PURE__ */ new Date()).toISOString()
      );
      const chatId = String(upd.message?.chat?.id ?? "");
      const rawText = (upd.message?.text || "").trim();
      if (chatId !== runtimeChatId || !rawText.startsWith("/")) {
        continue;
      }
      const [cmdRaw, ...rest] = rawText.split(/\s+/);
      const cmd = cmdRaw.toLowerCase().split("@")[0];
      const args = rest.join(" ");
      logTelegram("IN", cmd, rawText, "authorized");
      const reply = await commandHandler(cmd, args);
      await sendTelegramAlert(reply, `REPLY:${cmd}`);
      processed += 1;
    }
    return processed;
  } catch {
    return 0;
  }
}
function startTelegramPolling() {
  if (pollTimer) return getTelegramStatus();
  if (!runtimeBotToken || !runtimeChatId) {
    throw new Error("Configure Telegram Bot Token and Chat ID first.");
  }
  pollTimer = setInterval(() => {
    void pollTelegramOnce();
  }, 5e3);
  db.prepare("UPDATE integration_state SET telegram_polling_active = 1, updated_at = ? WHERE id = 1").run(
    (/* @__PURE__ */ new Date()).toISOString()
  );
  return getTelegramStatus();
}
function stopTelegramPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  db.prepare("UPDATE integration_state SET telegram_polling_active = 0, updated_at = ? WHERE id = 1").run(
    (/* @__PURE__ */ new Date()).toISOString()
  );
  return getTelegramStatus();
}
async function testSimulateTelegramCommand(rawText) {
  if (!commandHandler) throw new Error("Command handler not initialized");
  const [cmdRaw, ...rest] = rawText.trim().split(/\s+/);
  const cmd = (cmdRaw.startsWith("/") ? cmdRaw : `/${cmdRaw}`).toLowerCase();
  const args = rest.join(" ");
  logTelegram("IN", cmd, `${cmd}${args ? " " + args : ""}`, "simulated_ui");
  const reply = await commandHandler(cmd, args);
  logTelegram("OUT", `REPLY:${cmd}`, reply, "local_preview");
  return { command: cmd, reply };
}

// server/upstoxService.ts
import crypto from "crypto";
var runtimeAccessToken = process.env.UPSTOX_ACCESS_TOKEN || "";
var runtimeApiKey = process.env.UPSTOX_API_KEY || "";
var runtimeApiSecret = process.env.UPSTOX_API_SECRET || "";
var runtimeRedirectUri = process.env.UPSTOX_REDIRECT_URI || "";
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
function saveTokenMetadata(status, userIdOverride) {
  const meta = decodeJwtMeta(runtimeAccessToken);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    UPDATE integration_state
    SET upstox_user_id = ?,
        upstox_token_masked = ?,
        upstox_token_exp = ?,
        upstox_last_status = ?,
        upstox_last_checked = ?,
        updated_at = ?
    WHERE id = 1
  `).run(userIdOverride || meta.userId, maskToken(runtimeAccessToken), meta.expIso, status, now, now);
}
function getUpstoxStatus() {
  const row = db.prepare("SELECT * FROM integration_state WHERE id = 1").get();
  const meta = decodeJwtMeta(runtimeAccessToken);
  return {
    paper_trading_only: true,
    has_token: Boolean(runtimeAccessToken),
    token_masked: maskToken(runtimeAccessToken),
    has_api_key: Boolean(runtimeApiKey),
    has_api_secret: Boolean(runtimeApiSecret),
    redirect_uri: runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/callback` : ""),
    notifier_webhook_url: process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/notifier` : "/api/upstox/notifier",
    user_id: String(row.upstox_user_id || meta.userId || ""),
    token_exp: meta.expIso || String(row.upstox_token_exp || ""),
    token_expired: !runtimeAccessToken || meta.expired,
    remaining_minutes: meta.remainingMinutes,
    last_status: String(row.upstox_last_status || "unverified"),
    last_checked: String(row.upstox_last_checked || "")
  };
}
function updateUpstoxRuntimeConfig(input) {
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
  saveTokenMetadata("updated_in_memory");
  return getUpstoxStatus();
}
function createOAuthLoginUrl(customRedirectUri) {
  if (!runtimeApiKey) {
    throw new Error("Set your Upstox API Key (client_id) first to generate an OAuth login URL.");
  }
  const redirectUri = customRedirectUri?.trim() || runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, "")}/api/upstox/callback` : "");
  if (!redirectUri) {
    throw new Error("Redirect URI is required for Upstox OAuth login.");
  }
  const state = crypto.randomBytes(16).toString("hex");
  db.prepare("UPDATE integration_state SET upstox_pending_oauth_state = ?, updated_at = ? WHERE id = 1").run(
    state,
    (/* @__PURE__ */ new Date()).toISOString()
  );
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
  const row = db.prepare("SELECT upstox_pending_oauth_state FROM integration_state WHERE id = 1").get();
  if (state && row.upstox_pending_oauth_state && state !== row.upstox_pending_oauth_state) {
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
    saveTokenMetadata("exchange_failed");
    throw new Error(errMsg);
  }
  runtimeAccessToken = data.access_token;
  db.prepare("UPDATE integration_state SET upstox_pending_oauth_state = ?, updated_at = ? WHERE id = 1").run("", (/* @__PURE__ */ new Date()).toISOString());
  saveTokenMetadata("connected_oauth", data.user_id);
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
  saveTokenMetadata("awaiting_v3_approval");
  return {
    ok: true,
    message: "Approval request sent via Upstox push/WhatsApp notification. Once approved, Upstox will deliver the token to your Notifier Webhook.",
    data: data.data || {}
  };
}
function acceptNotifierWebhookToken(payload) {
  const tok = typeof payload.access_token === "string" ? payload.access_token.trim() : "";
  const userId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
  if (!tok || tok.length < 20) {
    return false;
  }
  runtimeAccessToken = tok;
  saveTokenMetadata("connected_v3_webhook", userId || void 0);
  return true;
}
async function verifyUpstoxTokenHealth() {
  if (!runtimeAccessToken) {
    saveTokenMetadata("missing_token");
    return { ok: false, reason: "No Upstox access token configured. Use Auto-Generate (v3) or OAuth Login (v2).", status: getUpstoxStatus() };
  }
  const meta = decodeJwtMeta(runtimeAccessToken);
  if (meta.expired) {
    saveTokenMetadata("expired");
    return { ok: false, reason: `Token expired at ${meta.expIso}. Request a fresh daily token.`, status: getUpstoxStatus() };
  }
  try {
    const resp = await fetch("https://api.upstox.com/v2/user/profile", {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(1e4)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.status === "error") {
      saveTokenMetadata("invalid_or_expired");
      return {
        ok: false,
        reason: data.errors?.[0]?.message || `Upstox returned HTTP ${resp.status}`,
        status: getUpstoxStatus()
      };
    }
    saveTokenMetadata("connected_live", data.data?.user_id);
    return {
      ok: true,
      profile: { user_id: data.data?.user_id, user_name: data.data?.user_name },
      status: getUpstoxStatus()
    };
  } catch (err) {
    saveTokenMetadata("network_error");
    return { ok: false, reason: `Network error reaching Upstox: ${err.message}`, status: getUpstoxStatus() };
  }
}
async function fetchUpstoxLiveLtps() {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) return null;
  const keys = NSE_UNIVERSE.map((i) => i.instrument_key).join(",");
  const url = `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${encodeURIComponent(keys)}`;
  try {
    const resp = await fetch(url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(8e3)
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    if (!json.data) return null;
    const map = {};
    for (const entry of Object.values(json.data)) {
      const match = NSE_UNIVERSE.find((i) => i.instrument_key === entry.instrument_token);
      if (match && typeof entry.last_price === "number" && entry.last_price > 0) {
        map[match.symbol] = entry.last_price;
      }
    }
    return Object.keys(map).length > 0 ? map : null;
  } catch {
    return null;
  }
}
async function fetchUpstoxIntradayCandles(instrumentKey) {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) return null;
  const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/1minute`;
  try {
    const resp = await fetch(url, {
      headers: { accept: "application/json", Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9e3)
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length < 10) return null;
    const chron = [...raw].reverse();
    const out = [];
    for (let i = 0; i < chron.length; i += 5) {
      const slice = chron.slice(i, i + 5);
      if (!slice.length) continue;
      const t = slice[0][0].includes("T") ? slice[0][0].split("T")[1].slice(0, 5) : slice[0][0].slice(0, 5);
      out.push({
        time: t,
        open: slice[0][1],
        high: Math.max(...slice.map((c) => c[2])),
        low: Math.min(...slice.map((c) => c[3])),
        close: slice[slice.length - 1][4],
        volume: slice.reduce((acc, c) => acc + c[5], 0)
      });
    }
    return out.length >= 6 ? out : null;
  } catch {
    return null;
  }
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
var replayCursor = 24;
var replayPlaying = false;
var replaySpeed = 4;
var replayTimer = null;
var sessionCandlesCache = {};
var dataSourceLabel = "replay_snapshot";
function rebuildReplayCache(scenario) {
  replayScenario = scenario;
  const next = {};
  for (const inst of NSE_UNIVERSE) {
    next[inst.symbol] = generateSessionCandles(inst, scenario);
  }
  sessionCandlesCache = next;
  dataSourceLabel = "replay_snapshot";
}
rebuildReplayCache("trending_bull");
function getVisibleCandlesMap() {
  const out = {};
  for (const inst of NSE_UNIVERSE) {
    const full = sessionCandlesCache[inst.symbol] || generateSessionCandles(inst, replayScenario);
    out[inst.symbol] = dataSourceLabel === "upstox_live" ? full : full.slice(0, Math.min(full.length, Math.max(8, replayCursor)));
  }
  return out;
}
function getFullCandles(symbol) {
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  return sessionCandlesCache[inst.symbol] || generateSessionCandles(inst, replayScenario);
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
function getReplayState() {
  const sample = sessionCandlesCache[NSE_UNIVERSE[0].symbol] || [];
  const visibleLen = Math.min(sample.length, replayCursor);
  const currentBar = sample[visibleLen - 1] || sample[0];
  return {
    scenario: replayScenario,
    data_source: dataSourceLabel,
    cursor: visibleLen,
    total_bars: sample.length,
    current_time: currentBar?.time || "09:15",
    playing: replayPlaying,
    speed: replaySpeed
  };
}
function loadReplayScenario(scenario, startCursor = 24) {
  stopReplay();
  rebuildReplayCache(scenario);
  replayCursor = Math.max(8, Math.min(72, startCursor));
  logDecision("REPLAY_LOADED", "", null, `Loaded ${scenario.replace("_", " ")} snapshot at bar ${replayCursor}/72.`, "replay");
  const state = getReplayState();
  broadcast("replay_tick", state);
  return state;
}
async function refreshLiveUpstoxMarketData() {
  const ltps = await fetchUpstoxLiveLtps();
  if (!ltps) {
    return { usedLive: false, message: "Upstox token expired or unavailable. Continuing on clearly labeled Replay Snapshot." };
  }
  let loaded = 0;
  for (const inst of NSE_UNIVERSE) {
    const candles = await fetchUpstoxIntradayCandles(inst.instrument_key);
    if (candles && candles.length >= 6) {
      sessionCandlesCache[inst.symbol] = candles;
      loaded += 1;
    } else if (ltps[inst.symbol]) {
      const existing = sessionCandlesCache[inst.symbol] || generateSessionCandles(inst, replayScenario);
      const last = existing[existing.length - 1];
      if (last) {
        last.close = ltps[inst.symbol];
        last.high = Math.max(last.high, ltps[inst.symbol]);
        last.low = Math.min(last.low, ltps[inst.symbol]);
      }
      sessionCandlesCache[inst.symbol] = existing;
    }
  }
  dataSourceLabel = "upstox_live";
  replayCursor = Math.max(...Object.values(sessionCandlesCache).map((c) => c.length));
  evaluatePriceAlerts();
  logDecision("LIVE_SYNC", "", null, `Synced read-only Upstox live quotes (${loaded} intraday candle series).`, "live");
  broadcast("market_sync", { data_source: "upstox_live", loaded });
  return { usedLive: true, message: `Synced live read-only quotes from Upstox (${loaded} full candle series).` };
}
function getTodayNetStats() {
  const trades = db.prepare("SELECT net_pnl, gross_pnl, total_charges, closed_at FROM paper_trades ORDER BY id ASC").all();
  const positions = db.prepare("SELECT * FROM paper_positions ORDER BY id ASC").all();
  const cfg = getRiskConfig();
  const slippageBps = Number(cfg.paper_slippage_bps || 5);
  const realizedNet = trades.reduce((a, t) => a + Number(t.net_pnl || 0), 0);
  const realizedGross = trades.reduce((a, t) => a + Number(t.gross_pnl || 0), 0);
  const totalCharges = trades.reduce((a, t) => a + Number(t.total_charges || 0), 0);
  let unrealizedNet = 0;
  let deployedMargin = 0;
  for (const p of positions) {
    const ltp = getLatestPrice(String(p.symbol));
    const ch = computeNseIntradayCharges(
      Number(p.entry_price),
      ltp,
      Number(p.qty),
      String(p.direction),
      slippageBps
    );
    unrealizedNet += ch.net_pnl;
    deployedMargin += Number(p.entry_price) * Number(p.qty) / Math.max(1, Number(p.leverage || 1));
  }
  let consecutiveLosses = 0;
  for (let i = trades.length - 1; i >= 0; i--) {
    if (trades[i].net_pnl < 0) consecutiveLosses += 1;
    else break;
  }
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
    win_count: trades.filter((t) => t.net_pnl > 0).length,
    win_rate: trades.length ? Math.round(trades.filter((t) => t.net_pnl > 0).length / trades.length * 1e3) / 10 : 0
  };
}
function openPaperPosition(input) {
  const cfg = getRiskConfig();
  if (cfg.kill_switch_active) {
    throw new Error("Risk Kill Switch is active. Reset it in Risk Rules before opening paper positions.");
  }
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) {
    throw new Error("Daily Goal Lock is active because your net profit target was achieved. Unlock to trade further.");
  }
  const openCountRow = db.prepare("SELECT COUNT(*) as cnt FROM paper_positions").get();
  if (openCountRow.cnt >= Number(cfg.max_open_positions || 3)) {
    throw new Error(`Max open positions limit (${cfg.max_open_positions}) reached.`);
  }
  const inst = findInstrument(input.symbol);
  if (!inst) {
    throw new Error(`Unknown NSE symbol: ${input.symbol}`);
  }
  const sectorRow = db.prepare("SELECT COUNT(*) as cnt FROM paper_positions WHERE sector = ?").get(inst.sector);
  if (sectorRow.cnt >= Number(cfg.sector_cap || 2)) {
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
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const info = db.prepare(`
      INSERT INTO paper_positions (
        symbol, sector, direction, qty, leverage, mode,
        entry_price, current_price, stop_loss, initial_stop_loss,
        target_price, trailing_trigger, strategy_tag, rationale, opened_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
    inst.symbol,
    inst.sector,
    input.direction,
    qty,
    leverage,
    mode,
    filledEntry,
    filledEntry,
    Number(input.stop_loss),
    Number(input.stop_loss),
    Number(input.target_price),
    Math.round(trailingTrigger * 100) / 100,
    input.strategy_tag || "Multi-Strategy",
    input.rationale || "Manual bracket paper order.",
    now
  );
  const msg = `PAPER ${input.direction} ${inst.symbol} x${qty} @ \u20B9${filledEntry.toFixed(2)} | Target \u20B9${Number(input.target_price).toFixed(2)} | SL \u20B9${Number(input.stop_loss).toFixed(2)} | Why: ${input.rationale || input.strategy_tag || "Strategy entry"}`;
  logDecision(input.direction, inst.symbol, filledEntry, msg, mode);
  void sendTelegramAlert(msg, "PAPER_ENTRY");
  broadcast("positions_updated", { action: "open", id: info.lastInsertRowid });
  return db.prepare("SELECT * FROM paper_positions WHERE id = ?").get(info.lastInsertRowid);
}
function closePaperPosition(posId, exitPrice, exitReason) {
  const pos = db.prepare("SELECT * FROM paper_positions WHERE id = ?").get(posId);
  if (!pos) throw new Error("Position not found");
  const cfg = getRiskConfig();
  const slippageBps = Number(cfg.paper_slippage_bps || 5);
  const direction = String(pos.direction);
  const ch = computeNseIntradayCharges(Number(pos.entry_price), exitPrice, Number(pos.qty), direction, slippageBps);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO paper_trades (
      symbol, sector, direction, qty, leverage, mode,
      entry_price, exit_price, stop_loss, target_price,
      gross_pnl, total_charges, brokerage, stt, exchange_txn,
      sebi, stamp_duty, gst, slippage, net_pnl,
      mfe, mae, exit_reason, strategy_tag, rationale,
      opened_at, closed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(pos.symbol),
    String(pos.sector),
    direction,
    Number(pos.qty),
    Number(pos.leverage),
    String(pos.mode),
    Number(pos.entry_price),
    Math.round(exitPrice * 100) / 100,
    Number(pos.stop_loss),
    Number(pos.target_price),
    ch.gross_pnl,
    ch.total_charges,
    ch.brokerage,
    ch.stt,
    ch.exchange_txn,
    ch.sebi,
    ch.stamp_duty,
    ch.gst,
    ch.slippage,
    ch.net_pnl,
    Number(pos.mfe || 0),
    Number(pos.mae || 0),
    exitReason,
    String(pos.strategy_tag),
    String(pos.rationale),
    String(pos.opened_at),
    now
  );
  db.prepare("DELETE FROM paper_positions WHERE id = ?").run(posId);
  const summaryMsg = `${exitReason} ${pos.symbol} x${pos.qty} @ \u20B9${exitPrice.toFixed(2)} | Gross \u20B9${ch.gross_pnl.toFixed(2)} \xB7 Fees/Slip -\u20B9${ch.total_charges.toFixed(2)} \xB7 Net ${ch.net_pnl >= 0 ? "+" : ""}\u20B9${ch.net_pnl.toFixed(2)}`;
  logDecision(exitReason, String(pos.symbol), exitPrice, summaryMsg, String(pos.mode));
  void sendTelegramAlert(summaryMsg, "PAPER_EXIT");
  const stats = getTodayNetStats();
  if (cfg.daily_goal_lock_enabled && stats.realized_net >= Number(cfg.daily_profit_goal || 100)) {
    db.prepare("UPDATE risk_config SET daily_goal_locked = 1, auto_trader_active = 0, updated_at = ? WHERE id = 1").run(now);
    const lockMsg = `Daily Net Goal achieved (\u20B9${stats.realized_net.toFixed(2)} / \u20B9${Number(cfg.daily_profit_goal).toFixed(2)}). Daily Goal Lock enabled to protect gains.`;
    logDecision("DAILY_GOAL_LOCK", String(pos.symbol), exitPrice, lockMsg, String(pos.mode));
    void sendTelegramAlert(lockMsg, "GOAL_LOCK");
  } else if (stats.realized_net <= -Math.abs(Number(cfg.daily_max_loss || 250))) {
    db.prepare("UPDATE risk_config SET kill_switch_active = 1, kill_switch_reason = ?, auto_trader_active = 0, updated_at = ? WHERE id = 1").run(
      `Daily max loss hit (\u20B9${stats.realized_net.toFixed(2)})`,
      now
    );
    const ksMsg = `Kill Switch engaged: Daily net loss reached \u20B9${stats.realized_net.toFixed(2)} (limit -\u20B9${Math.abs(Number(cfg.daily_max_loss)).toFixed(2)}).`;
    logDecision("KILL_SWITCH", "", exitPrice, ksMsg, String(pos.mode));
    void sendTelegramAlert(ksMsg, "KILL_SWITCH");
  } else if (stats.consecutive_losses >= Number(cfg.max_consecutive_losses || 2)) {
    db.prepare("UPDATE risk_config SET auto_trader_active = 0, updated_at = ? WHERE id = 1").run(now);
    const cdMsg = `Auto-trader paused after ${stats.consecutive_losses} consecutive losses to prevent tilt trading.`;
    logDecision("COOLDOWN_PAUSE", "", exitPrice, cdMsg, String(pos.mode));
    void sendTelegramAlert(cdMsg, "COOLDOWN");
  }
  broadcast("positions_updated", { action: "close", symbol: pos.symbol, net_pnl: ch.net_pnl });
  return { ...ch, exit_reason: exitReason, symbol: pos.symbol };
}
function squareOffAllPositions(reason = "MANUAL_SQUAREOFF_ALL") {
  const positions = db.prepare("SELECT id, symbol FROM paper_positions").all();
  const results = [];
  for (const p of positions) {
    results.push(closePaperPosition(p.id, getLatestPrice(p.symbol), reason));
  }
  return results;
}
function evaluatePositionsOnBar(barTime) {
  const cfg = getRiskConfig();
  const positions = db.prepare("SELECT * FROM paper_positions").all();
  const slippageBps = Number(cfg.paper_slippage_bps || 5);
  for (const p of positions) {
    const symbol = String(p.symbol);
    const candles = getVisibleCandles(symbol);
    const bar = candles[candles.length - 1];
    if (!bar) continue;
    const dir = String(p.direction);
    const isBuy = dir === "BUY";
    const entry = Number(p.entry_price);
    const qty = Number(p.qty);
    let sl = Number(p.stop_loss);
    const tp = Number(p.target_price);
    let beLocked = Boolean(p.breakeven_locked);
    let trailActive = Boolean(p.trailing_active);
    const fav = isBuy ? (bar.high - entry) * qty : (entry - bar.low) * qty;
    const adv = isBuy ? (bar.low - entry) * qty : (entry - bar.high) * qty;
    const mfe = Math.max(Number(p.mfe || 0), fav);
    const mae = Math.min(Number(p.mae || 0), adv);
    if (cfg.trailing_stop_enabled) {
      const beInfo = solveTargetForNetProfit(entry, qty, 2, dir, slippageBps);
      const trigger = Number(p.trailing_trigger);
      if (isBuy && bar.high >= trigger && !beLocked) {
        sl = Math.max(sl, beInfo.target_price);
        beLocked = true;
        trailActive = true;
        logDecision("BREAKEVEN_SHIFT", symbol, bar.high, `Price reached \u20B9${bar.high.toFixed(2)}. Moved SL to breakeven+fees \u20B9${sl.toFixed(2)} to protect trade from loss.`, String(p.mode));
      } else if (!isBuy && bar.low <= trigger && !beLocked) {
        sl = Math.min(sl, beInfo.target_price);
        beLocked = true;
        trailActive = true;
        logDecision("BREAKEVEN_SHIFT", symbol, bar.low, `Price reached \u20B9${bar.low.toFixed(2)}. Moved SL to breakeven+fees \u20B9${sl.toFixed(2)} to protect trade from loss.`, String(p.mode));
      } else if (trailActive) {
        const trailGap = Math.max(Math.abs(tp - entry) * 0.42, entry * 2e-3);
        const candidate = isBuy ? Math.round((bar.high - trailGap) * 20) / 20 : Math.round((bar.low + trailGap) * 20) / 20;
        if (isBuy && candidate > sl + 0.1 || !isBuy && candidate < sl - 0.1) {
          sl = candidate;
          logDecision("TRAIL_SL", symbol, bar.close, `Trailing stop ratcheted to \u20B9${sl.toFixed(2)} as momentum extended.`, String(p.mode));
        }
      }
    }
    db.prepare(`
      UPDATE paper_positions
      SET current_price = ?, stop_loss = ?, breakeven_locked = ?, trailing_active = ?, mfe = ?, mae = ?
      WHERE id = ?
    `).run(bar.close, sl, beLocked ? 1 : 0, trailActive ? 1 : 0, Math.round(mfe * 100) / 100, Math.round(mae * 100) / 100, Number(p.id));
    if (isBuy) {
      if (bar.low <= sl) {
        closePaperPosition(Number(p.id), sl, beLocked ? "TRAILING_SL" : "STOP_LOSS");
        continue;
      }
      if (bar.high >= tp) {
        closePaperPosition(Number(p.id), tp, "TARGET_HIT");
        continue;
      }
    } else {
      if (bar.high >= sl) {
        closePaperPosition(Number(p.id), sl, beLocked ? "TRAILING_SL" : "STOP_LOSS");
        continue;
      }
      if (bar.low <= tp) {
        closePaperPosition(Number(p.id), tp, "TARGET_HIT");
        continue;
      }
    }
    if ((barTime || bar.time) >= "15:10") {
      closePaperPosition(Number(p.id), bar.close, "MIS_SQUAREOFF_1515");
    }
  }
}
async function runAutoTraderStep() {
  const cfg = getRiskConfig();
  if (!cfg.auto_trader_active || cfg.kill_switch_active) return;
  if (cfg.daily_goal_locked && cfg.daily_goal_lock_enabled) return;
  const openRows = db.prepare("SELECT symbol FROM paper_positions").all();
  if (openRows.length >= Number(cfg.max_open_positions || 3)) return;
  const visible = getVisibleCandlesMap();
  const payload = {
    daily_profit_target: Number(cfg.daily_profit_goal || 100),
    risk_tier: String(cfg.risk_tier || "balanced"),
    leverage: Number(cfg.leverage || 5),
    capital_limit: Number(cfg.capital_per_stock || 1e4),
    slippage_bps: Number(cfg.paper_slippage_bps || 5),
    max_open_positions: Number(cfg.max_open_positions || 3),
    strategy_weights: cfg.strategy_weights,
    instruments: NSE_UNIVERSE.map((i) => ({ symbol: i.symbol, name: i.name, sector: i.sector, candles: visible[i.symbol] || [] }))
  };
  try {
    const planRes = await runPythonJson("goal_planner.py", payload);
    if (cfg.regime_filter_enabled && planRes.overall_regime === "CHOPPY") {
      logDecision("SKIP", "", null, "Regime filter paused auto-entry: Nifty/universe is CHOPPY (low ADX). Waiting for clean trend.", dataSourceLabel === "upstox_live" ? "live" : "replay");
      return;
    }
    const chosenPlan = planRes.plans.find((p) => p.recommended) || planRes.plans[1] || planRes.plans[0];
    if (!chosenPlan) return;
    const heldSymbols = new Set(openRows.map((r) => r.symbol));
    for (const leg of chosenPlan.legs) {
      const sym = String(leg.symbol);
      if (heldSymbols.has(sym)) continue;
      if (Number(leg.confidence || 0) < 42) {
        logDecision("SKIP", sym, Number(leg.entry_price), `Skipped ${sym}: confluence confidence ${leg.confidence}% below 42% auto-trade floor.`, dataSourceLabel === "upstox_live" ? "live" : "replay");
        continue;
      }
      const reasons = Array.isArray(leg.strategy_reasons) ? leg.strategy_reasons.join(" ") : "";
      openPaperPosition({
        symbol: sym,
        direction: String(leg.direction),
        qty: Number(leg.qty),
        leverage: Number(leg.leverage || cfg.leverage || 5),
        stop_loss: Number(leg.stop_loss),
        target_price: Number(leg.target_price),
        trailing_trigger: Number(leg.trailing_trigger),
        strategy_tag: `Auto ${chosenPlan.tier} Combo`,
        rationale: `${leg.agreeing_strategies}/${leg.total_strategies} strategies agreed (${leg.confidence}% conf). ${reasons}`.trim(),
        mode: dataSourceLabel === "upstox_live" ? "live" : "replay"
      });
      heldSymbols.add(sym);
      if (heldSymbols.size >= Number(cfg.max_open_positions || 3)) break;
    }
  } catch (err) {
    logDecision("AUTO_ERROR", "", null, `Auto-trader step error: ${err.message}`, dataSourceLabel === "upstox_live" ? "live" : "replay");
  }
}
function evaluatePriceAlerts() {
  const alerts = db.prepare("SELECT * FROM price_alerts WHERE active = 1 AND triggered = 0").all();
  if (!alerts.length) return;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (const a of alerts) {
    const sym = String(a.symbol);
    const candles = getVisibleCandles(sym);
    if (!candles.length) continue;
    const bar = candles[candles.length - 1];
    const open = candles[0].open;
    const chgPct = open > 0 ? (bar.close - open) / open * 100 : 0;
    const cond = String(a.condition_type);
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
      db.prepare("UPDATE price_alerts SET triggered = 1, triggered_at = ?, triggered_price = ? WHERE id = ?").run(
        now,
        bar.close,
        Number(a.id)
      );
      const note = String(a.note || "").trim();
      const msg = `ALERT: ${reason}${note ? ` \u2014 ${note}` : ""}`;
      logDecision("PRICE_ALERT", sym, bar.close, msg, dataSourceLabel === "upstox_live" ? "live" : "replay");
      void sendTelegramAlert(msg, "PRICE_ALERT");
      broadcast("alerts_updated", { id: Number(a.id), symbol: sym, price: bar.close });
    }
  }
}
async function stepReplayForward(bars = 1) {
  const sample = sessionCandlesCache[NSE_UNIVERSE[0].symbol] || [];
  const next = Math.min(sample.length, replayCursor + bars);
  if (next === replayCursor) {
    stopReplay();
    return getReplayState();
  }
  replayCursor = next;
  const currentBar = sample[replayCursor - 1];
  evaluatePriceAlerts();
  evaluatePositionsOnBar(currentBar?.time);
  await runAutoTraderStep();
  const state = getReplayState();
  broadcast("replay_tick", state);
  return state;
}
function startReplay(speed) {
  if (typeof speed === "number" && speed >= 1 && speed <= 20) {
    replaySpeed = speed;
  }
  stopReplay();
  replayPlaying = true;
  const intervalMs = Math.max(250, Math.round(2e3 / replaySpeed));
  replayTimer = setInterval(() => {
    void stepReplayForward(1).then((st2) => {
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
  const cfg = getRiskConfig();
  const stats = getTodayNetStats();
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
      const open = db.prepare("SELECT symbol, direction, qty, entry_price, current_price, stop_loss, target_price FROM paper_positions").all();
      if (!open.length) return "No open paper positions right now.";
      return open.map((p) => `${p.direction} ${p.symbol} x${p.qty} @ \u20B9${Number(p.entry_price).toFixed(2)} -> \u20B9${Number(p.current_price).toFixed(2)} (SL \u20B9${Number(p.stop_loss).toFixed(2)} / TP \u20B9${Number(p.target_price).toFixed(2)})`).join("\n");
    }
    case "/suggest": {
      const visible = getVisibleCandlesMap();
      const res = await runPythonJson("intraday_scanner.py", {
        strategy_weights: cfg.strategy_weights,
        instruments: NSE_UNIVERSE.map((i) => ({ symbol: i.symbol, name: i.name, sector: i.sector, candles: visible[i.symbol] || [] }))
      });
      const top3 = res.stocks.slice(0, 3).map((s) => `${s.action} ${s.symbol} @ \u20B9${s.ltp} (${s.confidence}% conf, SL \u20B9${s.suggested_sl}, TP \u20B9${s.suggested_target})`);
      return `Regime: ${res.overall_regime}
` + top3.join("\n");
    }
    case "/goal": {
      const amt = Number(args);
      if (!Number.isFinite(amt) || amt < 20) return "Usage: /goal <amount> (minimum \u20B920)";
      db.prepare("UPDATE risk_config SET daily_profit_goal = ?, net_target_per_trade = ?, daily_goal_locked = 0, updated_at = ? WHERE id = 1").run(amt, amt, (/* @__PURE__ */ new Date()).toISOString());
      logDecision("GOAL_UPDATED", "", null, `Daily net profit goal updated to \u20B9${amt} via Telegram.`, dataSourceLabel === "upstox_live" ? "live" : "replay");
      return `Updated Daily Net Profit Goal to \u20B9${amt.toFixed(2)}. Daily Goal Lock reset.`;
    }
    case "/pause":
      db.prepare("UPDATE risk_config SET auto_trader_active = 0, updated_at = ? WHERE id = 1").run((/* @__PURE__ */ new Date()).toISOString());
      return "Auto-Trader paused. Existing positions remain protected by SL/TP.";
    case "/auto":
    case "/resume":
      if (cfg.kill_switch_active) return "Cannot resume: Kill Switch is active.";
      db.prepare("UPDATE risk_config SET auto_trader_active = 1, updated_at = ? WHERE id = 1").run((/* @__PURE__ */ new Date()).toISOString());
      return "Auto-Trader ARMED in PAPER_TRADING_ONLY mode.";
    case "/squareoff": {
      const closed = squareOffAllPositions("TELEGRAM_SQUAREOFF");
      return `Squared off ${closed.length} paper position(s). Realized Net today: \u20B9${getTodayNetStats().realized_net.toFixed(2)}`;
    }
    default:
      return "Commands: /status /pnl /positions /suggest /goal <amt> /pause /auto /squareoff";
  }
}

// server.ts
initDatabase();
setTelegramCommandHandler(handleTelegramCommand);
var app = express();
app.use(express.json({ limit: "2mb" }));
var asyncRoute = (fn) => (req, res) => {
  fn(req, res).catch((err) => {
    const msg = err instanceof Error ? err.message : "Unexpected server error";
    res.status(400).json({ error: msg });
  });
};
app.get("/api/stream", (req, res) => {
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
});
app.get("/api/overview", (_req, res) => {
  const cfg = getRiskConfig();
  const stats = getTodayNetStats();
  const positions = db.prepare("SELECT * FROM paper_positions ORDER BY id DESC").all();
  const recentDecisions = db.prepare("SELECT * FROM decision_log ORDER BY id DESC LIMIT 20").all();
  res.json({
    paper_trading_only: PAPER_TRADING_ONLY,
    db_path: DB_DISPLAY_PATH,
    config: cfg,
    stats,
    replay: getReplayState(),
    scenarios: REPLAY_SCENARIOS,
    universe: NSE_UNIVERSE.map((i) => {
      const vc = getVisibleCandles(i.symbol);
      const open = vc.length ? vc[0].open : i.base_price;
      const ltp = vc.length ? vc[vc.length - 1].close : i.base_price;
      const changePct = open > 0 ? Math.round((ltp - open) / open * 1e4) / 100 : 0;
      return {
        ...i,
        ltp,
        change_pct: changePct
      };
    }),
    positions,
    recent_decisions: recentDecisions,
    upstox: getUpstoxStatus(),
    telegram: {
      configured: getTelegramStatus().configured,
      polling_active: getTelegramStatus().polling_active
    }
  });
});
app.get("/api/candles/:symbol", (req, res) => {
  const symbol = String(req.params.symbol || "RELIANCE").toUpperCase();
  const inst = findInstrument(symbol) || NSE_UNIVERSE[0];
  const candles = req.query.full === "1" ? getFullCandles(inst.symbol) : getVisibleCandles(inst.symbol);
  res.json({
    symbol: inst.symbol,
    name: inst.name,
    sector: inst.sector,
    instrument_key: inst.instrument_key,
    replay: getReplayState(),
    candles
  });
});
app.get(
  "/api/scanner",
  asyncRoute(async (_req, res) => {
    const cfg = getRiskConfig();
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
    res.json({ ...result, replay: getReplayState() });
  })
);
app.post(
  "/api/goal-plan",
  asyncRoute(async (req, res) => {
    const cfg = getRiskConfig();
    const dailyProfitTarget = Math.max(20, Number(req.body?.daily_profit_target ?? cfg.daily_profit_goal ?? 100));
    const riskTier = String(req.body?.risk_tier ?? cfg.risk_tier ?? "balanced").toLowerCase();
    const leverage = Math.max(1, Math.min(5, Number(req.body?.leverage ?? cfg.leverage ?? 5)));
    const capitalLimit = req.body?.capital_limit ? Number(req.body.capital_limit) : null;
    const slippageBps = Math.max(0, Math.min(50, Number(req.body?.slippage_bps ?? cfg.paper_slippage_bps ?? 5)));
    const strategyWeights = req.body?.strategy_weights || cfg.strategy_weights;
    const preferredSymbols = Array.isArray(req.body?.preferred_symbols) ? req.body.preferred_symbols.map((s) => String(s).toUpperCase()).filter(Boolean) : [];
    const plannerMode = String(req.body?.planner_mode || "goal_to_capital");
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
    logDecision(
      "PLAN_GENERATED",
      preferredSymbols.length === 1 ? preferredSymbols[0] : "",
      null,
      `Generated multi-strategy plans (${plannerMode}) for \u20B9${dailyProfitTarget} daily net goal (${riskTier} risk, ${leverage}x MIS, ${scopeText}).`,
      getReplayState().data_source === "upstox_live" ? "live" : "replay"
    );
    res.json({ ...result, preferred_symbols: preferredSymbols, planner_mode: plannerMode, replay: getReplayState() });
  })
);
app.post(
  "/api/goal-plan/activate",
  asyncRoute(async (req, res) => {
    const plan = req.body?.plan;
    const armAuto = Boolean(req.body?.arm_auto);
    const executeNow = Boolean(req.body?.execute_now);
    const dailyGoal = Number(req.body?.daily_profit_target || plan?.goal_target_net || 100);
    const riskTier = String(req.body?.risk_tier || "balanced");
    const leverage = Math.max(1, Math.min(5, Number(req.body?.leverage || 5)));
    db.prepare(`
      UPDATE risk_config
      SET daily_profit_goal = ?,
          net_target_per_trade = ?,
          risk_tier = ?,
          leverage = ?,
          daily_goal_locked = 0,
          auto_trader_active = ?,
          active_plan_json = ?,
          updated_at = ?
      WHERE id = 1
    `).run(dailyGoal, dailyGoal, riskTier, leverage, armAuto ? 1 : 0, JSON.stringify(plan || {}), (/* @__PURE__ */ new Date()).toISOString());
    const executed = [];
    if (executeNow && Array.isArray(plan?.legs)) {
      for (const leg of plan.legs) {
        try {
          const pos = openPaperPosition({
            symbol: String(leg.symbol),
            direction: String(leg.direction),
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
          logDecision("SKIP", String(leg.symbol), Number(leg.entry_price || 0), err.message, getReplayState().data_source === "upstox_live" ? "live" : "replay");
        }
      }
    }
    if (armAuto) {
      logDecision("AUTO_ARMED", "", null, `Goal Auto-Trader ARMED for \u20B9${dailyGoal} net daily target (${riskTier} risk).`, getReplayState().data_source === "upstox_live" ? "live" : "replay");
      void sendTelegramAlert(`ArthaPaper Auto-Trader ARMED \xB7 Goal: \u20B9${dailyGoal} net/day \xB7 Risk: ${riskTier} \xB7 PAPER_TRADING_ONLY=true`, "AUTO_ARMED");
      if (!executeNow) {
        await runAutoTraderStep();
      }
    }
    broadcast("config_updated", getRiskConfig());
    res.json({ config: getRiskConfig(), executed, stats: getTodayNetStats() });
  })
);
app.post("/api/paper/order", (req, res) => {
  try {
    const pos = openPaperPosition({
      symbol: String(req.body?.symbol || ""),
      direction: String(req.body?.direction || "BUY").toUpperCase() === "SHORT" ? "SHORT" : "BUY",
      qty: Number(req.body?.qty || 1),
      leverage: Number(req.body?.leverage || 5),
      stop_loss: Number(req.body?.stop_loss || 0),
      target_price: Number(req.body?.target_price || 0),
      trailing_trigger: req.body?.trailing_trigger ? Number(req.body.trailing_trigger) : void 0,
      strategy_tag: String(req.body?.strategy_tag || "Manual Ticket"),
      rationale: String(req.body?.rationale || "User-initiated capital-aware bracket paper order.")
    });
    res.json({ ok: true, paper_trading_only: true, position: pos, stats: getTodayNetStats() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.patch("/api/paper/positions/:id", (req, res) => {
  const id = Number(req.params.id);
  const pos = db.prepare("SELECT * FROM paper_positions WHERE id = ?").get(id);
  if (!pos) return res.status(404).json({ error: "Position not found" });
  const sl = req.body?.stop_loss !== void 0 ? Number(req.body.stop_loss) : Number(pos.stop_loss);
  const tp = req.body?.target_price !== void 0 ? Number(req.body.target_price) : Number(pos.target_price);
  db.prepare("UPDATE paper_positions SET stop_loss = ?, target_price = ? WHERE id = ?").run(sl, tp, id);
  logDecision("MODIFY_BRACKET", String(pos.symbol), getLatestPrice(String(pos.symbol)), `Updated SL to \u20B9${sl.toFixed(2)} and Target to \u20B9${tp.toFixed(2)}.`, String(pos.mode));
  broadcast("positions_updated", { action: "modify", id });
  res.json({ ok: true, position: db.prepare("SELECT * FROM paper_positions WHERE id = ?").get(id) });
});
app.post("/api/paper/positions/:id/close", (req, res) => {
  try {
    const id = Number(req.params.id);
    const pos = db.prepare("SELECT symbol FROM paper_positions WHERE id = ?").get(id);
    if (!pos) return res.status(404).json({ error: "Position not found" });
    const exitPrice = getLatestPrice(pos.symbol);
    const result = closePaperPosition(id, exitPrice, "MANUAL_EXIT");
    res.json({ ok: true, result, stats: getTodayNetStats() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post("/api/paper/squareoff-all", (_req, res) => {
  const results = squareOffAllPositions("MANUAL_SQUAREOFF_ALL");
  res.json({ ok: true, closed: results, stats: getTodayNetStats() });
});
app.get("/api/journal", (_req, res) => {
  const trades = db.prepare("SELECT * FROM paper_trades ORDER BY id DESC LIMIT 200").all();
  const positions = db.prepare("SELECT * FROM paper_positions ORDER BY id DESC").all();
  const decisions = db.prepare("SELECT * FROM decision_log ORDER BY id DESC LIMIT 150").all();
  const stats = getTodayNetStats();
  const asc = [...trades].reverse();
  const cfg = getRiskConfig();
  let eq = Number(cfg.capital_per_stock || 1e4);
  const equityCurve = [{ trade: 0, label: "Start", equity: Math.round(eq * 100) / 100 }];
  asc.forEach((t, idx) => {
    eq += Number(t.net_pnl || 0);
    equityCurve.push({ trade: idx + 1, label: `${t.symbol} #${t.id}`, equity: Math.round(eq * 100) / 100 });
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
  res.json({ trades, positions, decisions, stats, equity_curve: equityCurve, heatmap });
});
app.post("/api/fees/calculate", (req, res) => {
  const entry = Number(req.body?.entry_price || 1e3);
  const exit = Number(req.body?.exit_price || 1010);
  const qty = Math.max(1, Math.floor(Number(req.body?.qty || 10)));
  const direction = String(req.body?.direction || "BUY").toUpperCase() === "SHORT" ? "SHORT" : "BUY";
  const slippageBps = Math.max(0, Number(req.body?.slippage_bps ?? 5));
  const targetNet = Number(req.body?.target_net_profit ?? 100);
  const leverage = Math.max(1, Math.min(5, Number(req.body?.leverage ?? 5)));
  const breakdown = computeNseIntradayCharges(entry, exit, qty, direction, slippageBps);
  const solved = solveTargetForNetProfit(entry, qty, targetNet, direction, slippageBps);
  res.json({
    capital_1x: Math.round(entry * qty * 100) / 100,
    margin_required: Math.round(entry * qty / leverage * 100) / 100,
    leverage,
    breakdown,
    solved_target: solved
  });
});
app.get("/api/replay", (_req, res) => {
  res.json({ replay: getReplayState(), scenarios: REPLAY_SCENARIOS });
});
app.post("/api/replay/load", (req, res) => {
  const scenario = req.body?.scenario || "trending_bull";
  const cursor = req.body?.cursor ? Number(req.body.cursor) : 24;
  res.json(loadReplayScenario(scenario, cursor));
});
app.post(
  "/api/replay/step",
  asyncRoute(async (req, res) => {
    const bars = Math.max(1, Math.min(10, Number(req.body?.bars || 1)));
    res.json(await stepReplayForward(bars));
  })
);
app.post("/api/replay/play", (req, res) => {
  res.json(startReplay(req.body?.speed ? Number(req.body.speed) : void 0));
});
app.post("/api/replay/pause", (_req, res) => {
  res.json(stopReplay());
});
app.post("/api/replay/speed", (req, res) => {
  res.json(setReplaySpeed(Number(req.body?.speed || 4)));
});
app.post(
  "/api/strategy/backtest",
  asyncRoute(async (req, res) => {
    const symbol = String(req.body?.symbol || "RELIANCE").toUpperCase();
    const scenario = req.body?.scenario;
    if (scenario) {
      loadReplayScenario(scenario, 24);
    }
    const candles = getFullCandles(symbol);
    const params = req.body?.params || {};
    const result = await runPythonJson("backtest_engine.py", {
      symbol,
      candles,
      params
    });
    db.prepare("INSERT INTO strategy_runs (run_type, symbol, params_json, summary_json, created_at) VALUES (?, ?, ?, ?, ?)").run(
      "backtest",
      symbol,
      JSON.stringify(params),
      JSON.stringify(result.metrics || {}),
      (/* @__PURE__ */ new Date()).toISOString()
    );
    res.json({ symbol, ...result });
  })
);
app.post(
  "/api/strategy/optimize",
  asyncRoute(async (req, res) => {
    const symbol = String(req.body?.symbol || "RELIANCE").toUpperCase();
    const candles = getFullCandles(symbol);
    const cfg = getRiskConfig();
    const result = await runPythonJson("optimizer_montecarlo.py", {
      mode: req.body?.mode || "optimize",
      symbol,
      candles,
      capital: Number(req.body?.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(req.body?.leverage || cfg.leverage || 5),
      slippage_bps: Number(req.body?.slippage_bps || cfg.paper_slippage_bps || 5),
      daily_goal: Number(req.body?.daily_goal || cfg.daily_profit_goal || 100),
      iterations: Number(req.body?.iterations || 500),
      params: req.body?.params || {}
    });
    db.prepare("INSERT INTO strategy_runs (run_type, symbol, params_json, summary_json, created_at) VALUES (?, ?, ?, ?, ?)").run(
      String(req.body?.mode || "optimize"),
      symbol,
      JSON.stringify({ capital: req.body?.capital, leverage: req.body?.leverage, iterations: req.body?.iterations }),
      JSON.stringify(result.monte_carlo?.summary || result.summary || {}),
      (/* @__PURE__ */ new Date()).toISOString()
    );
    res.json(result);
  })
);
app.get("/api/strategy/runs", (_req, res) => {
  const rows = db.prepare("SELECT * FROM strategy_runs ORDER BY id DESC LIMIT 20").all();
  res.json({ runs: rows });
});
app.post(
  "/api/strategy/arena",
  asyncRoute(async (req, res) => {
    const symbol = String(req.body?.symbol || "RELIANCE").toUpperCase();
    const scenario = req.body?.scenario;
    if (scenario) {
      loadReplayScenario(scenario, 24);
    }
    const candles = getFullCandles(symbol);
    const cfg = getRiskConfig();
    const result = await runPythonJson("strategy_arena.py", {
      symbol,
      candles,
      capital: Number(req.body?.capital || cfg.capital_per_stock || 1e4),
      leverage: Number(req.body?.leverage || cfg.leverage || 5),
      slippage_bps: Number(req.body?.slippage_bps || cfg.paper_slippage_bps || 5)
    });
    res.json(result);
  })
);
app.get("/api/coach", (_req, res) => {
  const cfg = getRiskConfig();
  const stats = getTodayNetStats();
  const trades = db.prepare("SELECT * FROM paper_trades ORDER BY id ASC").all();
  const runsCount = db.prepare("SELECT COUNT(*) as cnt FROM strategy_runs").get().cnt;
  const upstox = getUpstoxStatus();
  const telegram = getTelegramStatus();
  const totalTrades = trades.length;
  const ruleExits = trades.filter((t) => ["TARGET_HIT", "TRAILING_SL", "STOP_LOSS", "MIS_SQUAREOFF_1515"].includes(String(t.exit_reason))).length;
  const manualPanicExits = trades.filter((t) => String(t.exit_reason) === "MANUAL_EXIT").length;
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
    { id: "upstox", label: "Verify active Upstox market-data token", done: upstox.has_token && !upstox.token_expired, detail: upstox.has_token ? upstox.token_expired ? "Token expired" : "Connected" : "Env secret not set" },
    { id: "telegram", label: "Configure Telegram alerts & two-way commands", done: telegram.configured, detail: telegram.configured ? "Configured" : "Env secret not set" }
  ];
  res.json({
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
      paper_trading_only: PAPER_TRADING_ONLY
    }
  });
});
app.get(
  "/api/portfolio",
  asyncRoute(async (_req, res) => {
    const cfg = getRiskConfig();
    const positions = db.prepare("SELECT * FROM paper_positions ORDER BY id DESC").all();
    const trades = db.prepare("SELECT * FROM paper_trades ORDER BY id DESC").all();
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
    res.json({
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
      stats: getTodayNetStats()
    });
  })
);
app.get("/api/alerts", (_req, res) => {
  const alerts = db.prepare("SELECT * FROM price_alerts ORDER BY id DESC").all();
  res.json({ alerts, universe: NSE_UNIVERSE.map((i) => ({ symbol: i.symbol, ltp: getLatestPrice(i.symbol) })) });
});
app.post("/api/alerts", (req, res) => {
  const symbol = String(req.body?.symbol || "").toUpperCase();
  if (!findInstrument(symbol)) return res.status(400).json({ error: `Unknown symbol: ${symbol}` });
  const cond = String(req.body?.condition_type || "PRICE_ABOVE");
  const allowedConds = /* @__PURE__ */ new Set(["PRICE_ABOVE", "PRICE_BELOW", "VWAP_CROSS_UP", "VWAP_CROSS_DN", "DAY_CHANGE_PCT_UP"]);
  if (!allowedConds.has(cond)) return res.status(400).json({ error: "Invalid alert condition." });
  const threshold = Number(req.body?.threshold ?? 0);
  const note = String(req.body?.note || "").slice(0, 180);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const info = db.prepare("INSERT INTO price_alerts (symbol, condition_type, threshold, note, active, triggered, created_at) VALUES (?, ?, ?, ?, 1, 0, ?)").run(symbol, cond, threshold, note, now);
  broadcast("alerts_updated", { action: "create", id: Number(info.lastInsertRowid) });
  res.json({ alert: db.prepare("SELECT * FROM price_alerts WHERE id = ?").get(Number(info.lastInsertRowid)) });
});
app.patch("/api/alerts/:id", (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM price_alerts WHERE id = ?").get(id);
  if (!existing) return res.status(404).json({ error: "Alert not found" });
  const active = req.body?.active !== void 0 ? req.body.active ? 1 : 0 : Number(existing.active);
  const reset = Boolean(req.body?.reset);
  if (reset) {
    db.prepare('UPDATE price_alerts SET active = ?, triggered = 0, triggered_at = "", triggered_price = NULL WHERE id = ?').run(active, id);
  } else {
    db.prepare("UPDATE price_alerts SET active = ? WHERE id = ?").run(active, id);
  }
  broadcast("alerts_updated", { action: "update", id });
  res.json({ alert: db.prepare("SELECT * FROM price_alerts WHERE id = ?").get(id) });
});
app.delete("/api/alerts/:id", (req, res) => {
  db.prepare("DELETE FROM price_alerts WHERE id = ?").run(Number(req.params.id));
  broadcast("alerts_updated", { action: "delete", id: Number(req.params.id) });
  res.json({ ok: true });
});
function csvCell(val) {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}
app.get("/api/reports/summary", (_req, res) => {
  const trades = db.prepare("SELECT * FROM paper_trades ORDER BY id DESC").all();
  const runs = db.prepare("SELECT * FROM strategy_runs ORDER BY id DESC LIMIT 40").all();
  const decisionsCount = db.prepare("SELECT COUNT(*) as cnt FROM decision_log").get().cnt;
  const alertsCount = db.prepare("SELECT COUNT(*) as cnt FROM price_alerts").get().cnt;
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
  res.json({
    counts: { trades: trades.length, strategy_runs: runs.length, decisions: decisionsCount, alerts: alertsCount },
    totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v * 100) / 100])),
    runs,
    config: getRiskConfig()
  });
});
app.get("/api/reports/csv/:kind", (req, res) => {
  const kind = String(req.params.kind);
  let csv = "";
  let filename = `arthapaper_${kind}.csv`;
  if (kind === "trades") {
    const rows = db.prepare("SELECT * FROM paper_trades ORDER BY id ASC").all();
    const headers = ["id", "symbol", "sector", "direction", "qty", "leverage", "mode", "entry_price", "exit_price", "stop_loss", "target_price", "gross_pnl", "brokerage", "stt", "exchange_txn", "sebi", "stamp_duty", "gst", "slippage", "total_charges", "net_pnl", "mfe", "mae", "exit_reason", "strategy_tag", "opened_at", "closed_at"];
    csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n");
  } else if (kind === "decisions") {
    const rows = db.prepare("SELECT * FROM decision_log ORDER BY id ASC").all();
    const headers = ["id", "event_type", "symbol", "price", "mode", "reasoning", "created_at"];
    csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n");
  } else if (kind === "strategy_runs") {
    const rows = db.prepare("SELECT * FROM strategy_runs ORDER BY id ASC").all();
    const headers = ["id", "run_type", "symbol", "params_json", "summary_json", "created_at"];
    csv = [headers.join(","), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(","))].join("\n");
  } else if (kind === "tax_summary") {
    const rows = db.prepare("SELECT * FROM paper_trades").all();
    const sum = (k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0).toFixed(2);
    csv = [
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
  } else {
    return res.status(404).json({ error: "Unknown CSV report kind" });
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(csv);
});
app.get("/api/challenges", (_req, res) => {
  const trades = db.prepare("SELECT * FROM paper_trades ORDER BY id ASC").all();
  const runs = db.prepare("SELECT * FROM strategy_runs").all();
  const decisions = db.prepare("SELECT event_type, reasoning FROM decision_log").all();
  const alertsCount = db.prepare("SELECT COUNT(*) as cnt FROM price_alerts").get().cnt;
  const stats = getTodayNetStats();
  const noManualPanic = trades.length > 0 && trades.every((t) => String(t.exit_reason) !== "MANUAL_EXIT");
  const shortWin = trades.some((t) => String(t.direction) === "SHORT" && Number(t.net_pnl) > 0);
  const goalLocked = decisions.some((d) => d.event_type === "DAILY_GOAL_LOCK");
  const chopLoaded = decisions.some((d) => d.reasoning.toLowerCase().includes("choppy"));
  const optimizerRun = runs.some((r) => String(r.run_type) === "optimize");
  const lowRuinFound = runs.some((r) => {
    try {
      const s = JSON.parse(String(r.summary_json || "{}"));
      return typeof s.prob_ruin === "number" && s.prob_ruin <= 5;
    } catch {
      return false;
    }
  });
  const challenges = [
    {
      id: "first_net_100",
      title: "Disciplined \u20B9100 Net Day",
      tier: "Foundation",
      description: "Reach \u20B9100+ realized net profit after all NSE intraday taxes and slippage with zero manual early exits.",
      completed: stats.realized_net >= 100 && noManualPanic,
      progress: `\u20B9${stats.realized_net.toFixed(2)} / \u20B9100.00${noManualPanic ? " \xB7 clean exits" : ""}`,
      action_tab: "goal_trader",
      action_label: "Open Goal Trader"
    },
    {
      id: "goal_lock_triggered",
      title: "Respect the Daily Goal Lock",
      tier: "Discipline",
      description: "Trigger the automated Daily Goal Lock at least once to prove you can stop trading while ahead.",
      completed: goalLocked,
      progress: goalLocked ? "Goal Lock achieved" : "Awaiting lock trigger",
      action_tab: "risk",
      action_label: "Check Risk Rules"
    },
    {
      id: "beat_chop",
      title: "Navigate a Choppy Sideways Day",
      tier: "Regime Control",
      description: "Load the Choppy Sideways Day replay snapshot to observe how the ADX regime filter protects breakouts.",
      completed: chopLoaded,
      progress: chopLoaded ? "Choppy session tested" : "Load Choppy replay",
      action_tab: "terminal",
      action_label: "Open Replay"
    },
    {
      id: "short_mastery",
      title: "Profitable Intraday Short",
      tier: "Execution",
      description: "Execute and close a profitable SHORT paper trade using exact NSE sell-first charges.",
      completed: shortWin,
      progress: shortWin ? "Short trade mastered" : "0 profitable shorts",
      action_tab: "terminal",
      action_label: "Trade Bear Setup"
    },
    {
      id: "alert_sentinel",
      title: "Automate Market Surveillance",
      tier: "Operations",
      description: "Create at least one persistent Price or VWAP Crossover alert routed to Telegram & decision log.",
      completed: alertsCount >= 1,
      progress: `${alertsCount} alert(s) configured`,
      action_tab: "alerts",
      action_label: "Create Alert"
    },
    {
      id: "mc_survivor",
      title: "Monte Carlo Survivor (<5% Ruin)",
      tier: "Quant Lab",
      description: "Run the Python Parameter Optimizer & Monte Carlo stress test and confirm a strategy with \u22645% ruin probability.",
      completed: optimizerRun && lowRuinFound,
      progress: optimizerRun ? lowRuinFound ? "Low-ruin set verified" : "High ruin \u2014 tune params" : "Run Optimizer",
      action_tab: "strategy_lab",
      action_label: "Open Strategy Lab"
    }
  ];
  const completedCount = challenges.filter((c) => c.completed).length;
  res.json({
    completed_count: completedCount,
    total_count: challenges.length,
    completion_pct: Math.round(completedCount / challenges.length * 100),
    challenges
  });
});
app.get("/api/risk", (_req, res) => {
  res.json({ config: getRiskConfig(), stats: getTodayNetStats() });
});
app.put("/api/risk", (req, res) => {
  const cur = getRiskConfig();
  const b = req.body || {};
  const nextWeights = b.strategy_weights ? JSON.stringify(b.strategy_weights) : String(cur.strategy_weights_json);
  const killActive = b.kill_switch_active !== void 0 ? b.kill_switch_active ? 1 : 0 : cur.kill_switch_active ? 1 : 0;
  const autoActive = killActive ? 0 : b.auto_trader_active !== void 0 ? b.auto_trader_active ? 1 : 0 : cur.auto_trader_active ? 1 : 0;
  db.prepare(`
    UPDATE risk_config
    SET capital_per_stock = ?,
        net_target_per_trade = ?,
        daily_profit_goal = ?,
        daily_max_loss = ?,
        max_open_positions = ?,
        paper_slippage_bps = ?,
        max_consecutive_losses = ?,
        sector_cap = ?,
        leverage = ?,
        risk_tier = ?,
        adx_min_threshold = ?,
        daily_goal_lock_enabled = ?,
        trailing_stop_enabled = ?,
        regime_filter_enabled = ?,
        kill_switch_active = ?,
        kill_switch_reason = ?,
        daily_goal_locked = ?,
        auto_trader_active = ?,
        strategy_weights_json = ?,
        updated_at = ?
    WHERE id = 1
  `).run(
    Number(b.capital_per_stock ?? cur.capital_per_stock),
    Number(b.net_target_per_trade ?? cur.net_target_per_trade),
    Number(b.daily_profit_goal ?? cur.daily_profit_goal),
    Number(b.daily_max_loss ?? cur.daily_max_loss),
    Math.max(1, Math.min(3, Number(b.max_open_positions ?? cur.max_open_positions))),
    Math.max(0, Math.min(50, Number(b.paper_slippage_bps ?? cur.paper_slippage_bps))),
    Math.max(1, Number(b.max_consecutive_losses ?? cur.max_consecutive_losses)),
    Math.max(1, Number(b.sector_cap ?? cur.sector_cap)),
    Math.max(1, Math.min(5, Number(b.leverage ?? cur.leverage))),
    String(b.risk_tier ?? cur.risk_tier),
    Number(b.adx_min_threshold ?? cur.adx_min_threshold),
    b.daily_goal_lock_enabled !== void 0 ? b.daily_goal_lock_enabled ? 1 : 0 : cur.daily_goal_lock_enabled ? 1 : 0,
    b.trailing_stop_enabled !== void 0 ? b.trailing_stop_enabled ? 1 : 0 : cur.trailing_stop_enabled ? 1 : 0,
    b.regime_filter_enabled !== void 0 ? b.regime_filter_enabled ? 1 : 0 : cur.regime_filter_enabled ? 1 : 0,
    killActive,
    killActive ? String(b.kill_switch_reason || cur.kill_switch_reason || "Manual emergency lock") : "",
    b.daily_goal_locked !== void 0 ? b.daily_goal_locked ? 1 : 0 : cur.daily_goal_locked ? 1 : 0,
    autoActive,
    nextWeights,
    (/* @__PURE__ */ new Date()).toISOString()
  );
  if (b.kill_switch_active === true) {
    squareOffAllPositions("KILL_SWITCH_EXIT");
    logDecision("KILL_SWITCH", "", null, "Emergency Kill Switch triggered manually. Open positions squared off and auto-trading locked.", getReplayState().data_source === "upstox_live" ? "live" : "replay");
    void sendTelegramAlert("EMERGENCY KILL SWITCH engaged in ArthaPaper. All paper positions squared off.", "KILL_SWITCH");
  } else if (b.kill_switch_active === false && cur.kill_switch_active) {
    logDecision("KILL_SWITCH_RESET", "", null, "Risk Kill Switch manually reset by user.", getReplayState().data_source === "upstox_live" ? "live" : "replay");
  }
  broadcast("config_updated", getRiskConfig());
  res.json({ config: getRiskConfig(), stats: getTodayNetStats() });
});
app.get("/api/upstox/status", (_req, res) => {
  res.json(getUpstoxStatus());
});
app.post("/api/upstox/config", (req, res) => {
  const status = updateUpstoxRuntimeConfig({
    access_token: req.body?.access_token,
    api_key: req.body?.api_key,
    api_secret: req.body?.api_secret,
    redirect_uri: req.body?.redirect_uri
  });
  res.json(status);
});
app.post(
  "/api/upstox/verify",
  asyncRoute(async (_req, res) => {
    res.json(await verifyUpstoxTokenHealth());
  })
);
app.post("/api/upstox/oauth-url", (req, res) => {
  try {
    res.json(createOAuthLoginUrl(req.body?.redirect_uri));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post(
  "/api/upstox/exchange-code",
  asyncRoute(async (req, res) => {
    const code = String(req.body?.code || "");
    if (!code) throw new Error("Authorization code is required.");
    const status = await exchangeUpstoxAuthCode(code, req.body?.state, req.body?.redirect_uri);
    logDecision("UPSTOX_TOKEN", "", null, "Generated fresh Upstox access token via OAuth v2 code exchange.", "live");
    res.json(status);
  })
);
app.get("/api/upstox/callback", (req, res) => {
  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  if (!code) {
    res.status(400).send("Missing Upstox authorization code. Return to ArthaPaper Integrations.");
    return;
  }
  exchangeUpstoxAuthCode(code, state).then(() => {
    logDecision("UPSTOX_TOKEN", "", null, "Completed Upstox OAuth v2 redirect callback and stored fresh token in server memory.", "live");
    res.send("Upstox token generated successfully and stored in ArthaPaper server memory. You may close this tab.");
  }).catch((err) => {
    res.status(400).send(`Token exchange failed: ${err.message}`);
  });
});
app.post(
  "/api/upstox/request-token-v3",
  asyncRoute(async (_req, res) => {
    const result = await requestUpstoxAccessTokenV3();
    logDecision("UPSTOX_V3_REQ", "", null, "Sent Upstox v3 Access Token approval request to user mobile/WhatsApp.", "live");
    res.json(result);
  })
);
app.post("/api/upstox/notifier", (req, res) => {
  const accepted = acceptNotifierWebhookToken(req.body || {});
  if (accepted) {
    logDecision("UPSTOX_TOKEN", "", null, "Received fresh Upstox access token via v3 Notifier Webhook.", "live");
    void sendTelegramAlert("Upstox daily access token refreshed automatically via v3 Notifier Webhook.", "TOKEN_REFRESH");
    broadcast("upstox_updated", getUpstoxStatus());
  }
  res.json({ status: "success", accepted });
});
app.post(
  "/api/upstox/sync-market",
  asyncRoute(async (_req, res) => {
    res.json(await refreshLiveUpstoxMarketData());
  })
);
app.get("/api/telegram/status", (_req, res) => {
  res.json(getTelegramStatus());
});
app.post("/api/telegram/config", (req, res) => {
  res.json(updateTelegramConfig(req.body?.bot_token, req.body?.chat_id));
});
app.post(
  "/api/telegram/test",
  asyncRoute(async (_req, res) => {
    const stats = getTodayNetStats();
    const cfg = getRiskConfig();
    const msg = `ArthaPaper Connected \xB7 PAPER_TRADING_ONLY=true \xB7 Goal: \u20B9${cfg.daily_profit_goal} \xB7 Today Net: \u20B9${stats.realized_net.toFixed(2)}`;
    res.json(await sendTelegramAlert(msg, "TEST_PING"));
  })
);
app.post("/api/telegram/polling", (req, res) => {
  try {
    const enable = Boolean(req.body?.enable);
    res.json(enable ? startTelegramPolling() : stopTelegramPolling());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post(
  "/api/telegram/simulate-cmd",
  asyncRoute(async (req, res) => {
    const cmdText = String(req.body?.command || "/status");
    res.json(await testSimulateTelegramCommand(cmdText));
  })
);
var ALLOWED_EXPORTS = {
  schema: { file: "mssql_schema.sql", mime: "application/sql; charset=utf-8" },
  exporter: { file: "mssql_sync_exporter.py", mime: "text/x-python; charset=utf-8" }
};
app.get("/api/exports/:kind", (req, res) => {
  const entry = ALLOWED_EXPORTS[String(req.params.kind)];
  if (!entry) return res.status(404).json({ error: "Unknown export file" });
  const baseDir = path3.resolve(process.cwd(), "python");
  const fullPath = path3.resolve(baseDir, entry.file);
  if (!fullPath.startsWith(baseDir + path3.sep) || !fs2.existsSync(fullPath)) {
    return res.status(404).json({ error: "Export file missing" });
  }
  if (req.query.download === "1") {
    res.setHeader("Content-Disposition", `attachment; filename="${entry.file}"`);
  }
  res.setHeader("Content-Type", entry.mime);
  res.send(fs2.readFileSync(fullPath, "utf8"));
});
async function bootstrap() {
  const PORT = Number(process.env.PORT || 3e3);
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path3.resolve(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ArthaPaper server listening on http://localhost:${PORT} (PAPER_TRADING_ONLY=true)`);
  });
}
bootstrap().catch((err) => {
  console.error("Failed to start ArthaPaper server:", err);
  process.exit(1);
});
