import { desc, eq } from 'drizzle-orm';
import { db, logTelegram, serializeTelegramLog } from './db.ts';
import { integrationState, telegramLogs } from '../src/db/schema.ts';

// Strictly per-user DB-synced in-memory runtime credentials (never preloaded from server .env)
let runtimeBotToken = '';
let runtimeChatId = '';
let pollTimer: NodeJS.Timeout | null = null;
let commandHandler: ((cmd: string, args: string) => Promise<string>) | null = null;

function maskBotToken(tok: string): string {
  if (!tok || tok.length < 10) return tok ? '••••••' : '';
  return `${tok.slice(0, 6)}••••${tok.slice(-4)}`;
}

async function ensureIntegrationRow() {
  await db
    .insert(integrationState)
    .values({ id: 1, updatedAt: new Date() })
    .onConflictDoNothing({ target: integrationState.id });
}

export function setTelegramCommandHandler(fn: (cmd: string, args: string) => Promise<string>) {
  commandHandler = fn;
}

export async function getTelegramStatus() {
  await ensureIntegrationRow();
  const [row] = await db.select().from(integrationState).where(eq(integrationState.id, 1));
  const logs = await db.select().from(telegramLogs).orderBy(desc(telegramLogs.id)).limit(30);
  return {
    configured: Boolean(runtimeBotToken && runtimeChatId),
    has_bot_token: Boolean(runtimeBotToken),
    bot_token_masked: maskBotToken(runtimeBotToken),
    chat_id_masked: runtimeChatId ? `••••${runtimeChatId.slice(-4)}` : '',
    polling_active: Boolean(pollTimer),
    last_update_id: Number(row?.telegramLastUpdateId ?? 0),
    logs: logs.map(serializeTelegramLog),
  };
}

export async function updateTelegramConfig(botToken?: string, chatId?: string, replace = false) {
  if (replace) {
    runtimeBotToken = typeof botToken === 'string' ? botToken.trim() : '';
    runtimeChatId = typeof chatId === 'string' ? chatId.trim() : '';
    if ((!runtimeBotToken || !runtimeChatId) && pollTimer) {
      await stopTelegramPolling();
    }
    return getTelegramStatus();
  }
  if (typeof botToken === 'string' && botToken.trim()) {
    runtimeBotToken = botToken.trim();
  }
  if (typeof chatId === 'string' && chatId.trim()) {
    runtimeChatId = chatId.trim();
  }
  return getTelegramStatus();
}

export async function sendTelegramAlert(text: string, eventType = 'ALERT'): Promise<{ ok: boolean; error?: string }> {
  if (!runtimeBotToken || !runtimeChatId) {
    await logTelegram('OUT', eventType, text, 'skipped_not_configured');
    return { ok: false, error: 'Telegram bot token or chat ID not configured in server secrets.' };
  }
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/sendMessage`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: runtimeChatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!resp.ok || !data.ok) {
      await logTelegram('OUT', eventType, text, `error:${data.description || resp.status}`);
      return { ok: false, error: data.description || `HTTP ${resp.status}` };
    }
    await logTelegram('OUT', eventType, text, 'sent');
    return { ok: true };
  } catch (err) {
    await logTelegram('OUT', eventType, text, 'network_error');
    return { ok: false, error: (err as Error).message };
  }
}

export async function pollTelegramOnce(): Promise<number> {
  if (!runtimeBotToken || !runtimeChatId || !commandHandler) return 0;
  await ensureIntegrationRow();
  const [row] = await db
    .select({ lastUpdateId: integrationState.telegramLastUpdateId })
    .from(integrationState)
    .where(eq(integrationState.id, 1));
  const offset = Number(row?.lastUpdateId ?? 0) + 1;
  try {
    const url = `https://api.telegram.org/bot${encodeURIComponent(runtimeBotToken)}/getUpdates?offset=${offset}&timeout=1&limit=10`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!resp.ok) return 0;
    const data = (await resp.json()) as {
      ok?: boolean;
      result?: Array<{ update_id: number; message?: { chat?: { id?: number | string }; text?: string } }>;
    };
    if (!data.ok || !Array.isArray(data.result)) return 0;

    let processed = 0;
    for (const upd of data.result) {
      await db
        .update(integrationState)
        .set({ telegramLastUpdateId: upd.update_id, updatedAt: new Date() })
        .where(eq(integrationState.id, 1));
      const chatId = String(upd.message?.chat?.id ?? '');
      const rawText = (upd.message?.text || '').trim();
      // Strictly verify sender matches configured owner chat_id
      if (chatId !== runtimeChatId || !rawText.startsWith('/')) {
        continue;
      }
      const [cmdRaw, ...rest] = rawText.split(/\s+/);
      const cmd = cmdRaw.toLowerCase().split('@')[0];
      const args = rest.join(' ');
      await logTelegram('IN', cmd, rawText, 'authorized');
      const reply = await commandHandler(cmd, args);
      await sendTelegramAlert(reply, `REPLY:${cmd}`);
      processed += 1;
    }
    return processed;
  } catch {
    return 0;
  }
}

export async function startTelegramPolling() {
  if (pollTimer) return getTelegramStatus();
  if (!runtimeBotToken || !runtimeChatId) {
    throw new Error('Configure Telegram Bot Token and Chat ID first.');
  }
  pollTimer = setInterval(() => {
    void pollTelegramOnce();
  }, 5000);
  await ensureIntegrationRow();
  await db
    .update(integrationState)
    .set({ telegramPollingActive: true, updatedAt: new Date() })
    .where(eq(integrationState.id, 1));
  return getTelegramStatus();
}

export async function stopTelegramPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  await ensureIntegrationRow();
  await db
    .update(integrationState)
    .set({ telegramPollingActive: false, updatedAt: new Date() })
    .where(eq(integrationState.id, 1));
  return getTelegramStatus();
}

export async function testSimulateTelegramCommand(rawText: string) {
  if (!commandHandler) throw new Error('Command handler not initialized');
  const [cmdRaw, ...rest] = rawText.trim().split(/\s+/);
  const cmd = (cmdRaw.startsWith('/') ? cmdRaw : `/${cmdRaw}`).toLowerCase();
  const args = rest.join(' ');
  await logTelegram('IN', cmd, `${cmd}${args ? ' ' + args : ''}`, 'simulated_ui');
  const reply = await commandHandler(cmd, args);
  await logTelegram('OUT', `REPLY:${cmd}`, reply, 'local_preview');
  return { command: cmd, reply };
}
