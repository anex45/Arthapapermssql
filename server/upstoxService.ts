import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from './db.ts';
import { integrationState } from '../src/db/schema.ts';
import { NSE_UNIVERSE, type Candle } from './instruments.ts';

// Strictly server-side in-memory runtime credentials (seeded from env only, never hardcoded)
let runtimeAccessToken = process.env.UPSTOX_ACCESS_TOKEN || '';
let runtimeApiKey = process.env.UPSTOX_API_KEY || '';
let runtimeApiSecret = process.env.UPSTOX_API_SECRET || '';
let runtimeRedirectUri = process.env.UPSTOX_REDIRECT_URI || '';

function maskToken(tok: string): string {
  if (!tok || tok.length < 16) return tok ? '••••••••' : '';
  return `${tok.slice(0, 6)}••••${tok.slice(-4)}`;
}

export function decodeJwtMeta(tok: string): { userId: string; expIso: string; expired: boolean; remainingMinutes: number } {
  if (!tok) return { userId: '', expIso: '', expired: true, remainingMinutes: 0 };
  try {
    const parts = tok.split('.');
    if (parts.length < 2) return { userId: '', expIso: '', expired: false, remainingMinutes: 0 };
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    const expMs = typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
    const nowMs = Date.now();
    const expired = expMs > 0 && expMs <= nowMs;
    const remainingMinutes = expMs > 0 ? Math.max(0, Math.round((expMs - nowMs) / 60000)) : 0;
    return {
      userId: String(payload.sub || ''),
      expIso: expMs > 0 ? new Date(expMs).toISOString() : '',
      expired,
      remainingMinutes,
    };
  } catch {
    return { userId: '', expIso: '', expired: false, remainingMinutes: 0 };
  }
}

async function ensureIntegrationRow() {
  await db
    .insert(integrationState)
    .values({ id: 1, updatedAt: new Date() })
    .onConflictDoNothing({ target: integrationState.id });
}

async function saveTokenMetadata(status: string, userIdOverride?: string) {
  await ensureIntegrationRow();
  const meta = decodeJwtMeta(runtimeAccessToken);
  const nowIso = new Date().toISOString();
  await db
    .update(integrationState)
    .set({
      upstoxUserId: userIdOverride || meta.userId,
      upstoxTokenMasked: maskToken(runtimeAccessToken),
      upstoxTokenExp: meta.expIso,
      upstoxLastStatus: status,
      upstoxLastChecked: nowIso,
      updatedAt: new Date(),
    })
    .where(eq(integrationState.id, 1));
}

export async function getUpstoxStatus() {
  await ensureIntegrationRow();
  const [row] = await db.select().from(integrationState).where(eq(integrationState.id, 1));
  const meta = decodeJwtMeta(runtimeAccessToken);
  return {
    paper_trading_only: true,
    has_token: Boolean(runtimeAccessToken),
    token_masked: maskToken(runtimeAccessToken),
    has_api_key: Boolean(runtimeApiKey),
    has_api_secret: Boolean(runtimeApiSecret),
    redirect_uri:
      runtimeRedirectUri || (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/upstox/callback` : ''),
    notifier_webhook_url: process.env.APP_URL
      ? `${process.env.APP_URL.replace(/\/$/, '')}/api/upstox/notifier`
      : '/api/upstox/notifier',
    user_id: String(row?.upstoxUserId || meta.userId || ''),
    token_exp: meta.expIso || String(row?.upstoxTokenExp || ''),
    token_expired: !runtimeAccessToken || meta.expired,
    remaining_minutes: meta.remainingMinutes,
    last_status: String(row?.upstoxLastStatus || 'unverified'),
    last_checked: String(row?.upstoxLastChecked || ''),
  };
}

export async function updateUpstoxRuntimeConfig(input: {
  access_token?: string;
  api_key?: string;
  api_secret?: string;
  redirect_uri?: string;
}) {
  if (typeof input.access_token === 'string' && input.access_token.trim()) {
    runtimeAccessToken = input.access_token.trim();
  }
  if (typeof input.api_key === 'string') {
    runtimeApiKey = input.api_key.trim();
  }
  if (typeof input.api_secret === 'string' && input.api_secret.trim()) {
    runtimeApiSecret = input.api_secret.trim();
  }
  if (typeof input.redirect_uri === 'string') {
    runtimeRedirectUri = input.redirect_uri.trim();
  }
  await saveTokenMetadata('updated_in_memory');
  return getUpstoxStatus();
}

export async function createOAuthLoginUrl(
  customRedirectUri?: string
): Promise<{ loginUrl: string; state: string; redirectUri: string }> {
  if (!runtimeApiKey) {
    throw new Error('Set your Upstox API Key (client_id) first to generate an OAuth login URL.');
  }
  const redirectUri =
    customRedirectUri?.trim() ||
    runtimeRedirectUri ||
    (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/upstox/callback` : '');
  if (!redirectUri) {
    throw new Error('Redirect URI is required for Upstox OAuth login.');
  }
  const state = crypto.randomBytes(16).toString('hex');
  await ensureIntegrationRow();
  await db
    .update(integrationState)
    .set({ upstoxPendingOauthState: state, updatedAt: new Date() })
    .where(eq(integrationState.id, 1));

  const url = new URL('https://api.upstox.com/v2/login/authorization/dialog');
  url.searchParams.set('client_id', runtimeApiKey);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  return { loginUrl: url.toString(), state, redirectUri };
}

export async function exchangeUpstoxAuthCode(code: string, state?: string, customRedirectUri?: string) {
  if (!runtimeApiKey || !runtimeApiSecret) {
    throw new Error('Upstox API Key and API Secret are required to exchange an authorization code.');
  }
  await ensureIntegrationRow();
  const [row] = await db
    .select({ pendingState: integrationState.upstoxPendingOauthState })
    .from(integrationState)
    .where(eq(integrationState.id, 1));

  if (state && row?.pendingState && state !== row.pendingState) {
    throw new Error('OAuth state mismatch. Please restart the login flow.');
  }
  const redirectUri =
    customRedirectUri?.trim() ||
    runtimeRedirectUri ||
    (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/upstox/callback` : '');

  const body = new URLSearchParams({
    code: code.trim(),
    client_id: runtimeApiKey,
    client_secret: runtimeApiSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
  });

  const resp = await fetch('https://api.upstox.com/v2/login/authorization/token', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    signal: AbortSignal.timeout(12000),
  });
  const data = (await resp.json()) as {
    access_token?: string;
    user_id?: string;
    message?: string;
    errors?: Array<{ message?: string }>;
  };
  if (!resp.ok || !data.access_token) {
    const errMsg = data.message || data.errors?.[0]?.message || `Upstox token exchange failed (${resp.status})`;
    await saveTokenMetadata('exchange_failed');
    throw new Error(errMsg);
  }
  runtimeAccessToken = data.access_token;
  await db
    .update(integrationState)
    .set({ upstoxPendingOauthState: '', updatedAt: new Date() })
    .where(eq(integrationState.id, 1));
  await saveTokenMetadata('connected_oauth', data.user_id);
  return getUpstoxStatus();
}

export async function requestUpstoxAccessTokenV3() {
  if (!runtimeApiKey || !runtimeApiSecret) {
    throw new Error('Upstox API Key and API Secret are required to send a v3 Access Token Request.');
  }
  const url = `https://api.upstox.com/v3/login/auth/token/request/${encodeURIComponent(runtimeApiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ client_secret: runtimeApiSecret }),
    signal: AbortSignal.timeout(12000),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: { authorization_expiry?: string; notifier_url?: string };
    errors?: Array<{ message?: string }>;
  };
  if (!resp.ok) {
    const errMsg = data.message || data.errors?.[0]?.message || `Upstox v3 token request failed (${resp.status})`;
    throw new Error(errMsg);
  }
  await saveTokenMetadata('awaiting_v3_approval');
  return {
    ok: true,
    message:
      'Approval request sent via Upstox push/WhatsApp notification. Once approved, Upstox will deliver the token to your Notifier Webhook.',
    data: data.data || {},
  };
}

export async function acceptNotifierWebhookToken(payload: Record<string, unknown>) {
  const tok = typeof payload.access_token === 'string' ? payload.access_token.trim() : '';
  const userId = typeof payload.user_id === 'string' ? payload.user_id.trim() : '';
  if (!tok || tok.length < 20) {
    return false;
  }
  runtimeAccessToken = tok;
  await saveTokenMetadata('connected_v3_webhook', userId || undefined);
  return true;
}

export async function verifyUpstoxTokenHealth() {
  if (!runtimeAccessToken) {
    await saveTokenMetadata('missing_token');
    return {
      ok: false,
      reason: 'No Upstox access token configured. Use Auto-Generate (v3) or OAuth Login (v2).',
      status: await getUpstoxStatus(),
    };
  }
  const meta = decodeJwtMeta(runtimeAccessToken);
  if (meta.expired) {
    await saveTokenMetadata('expired');
    return {
      ok: false,
      reason: `Token expired at ${meta.expIso}. Request a fresh daily token.`,
      status: await getUpstoxStatus(),
    };
  }
  try {
    const resp = await fetch('https://api.upstox.com/v2/user/profile', {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(10000),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      status?: string;
      data?: { user_id?: string; user_name?: string; email?: string };
      errors?: Array<{ message?: string }>;
    };
    if (!resp.ok || data.status === 'error') {
      await saveTokenMetadata('invalid_or_expired');
      return {
        ok: false,
        reason: data.errors?.[0]?.message || `Upstox returned HTTP ${resp.status}`,
        status: await getUpstoxStatus(),
      };
    }
    await saveTokenMetadata('connected_live', data.data?.user_id);
    return {
      ok: true,
      profile: { user_id: data.data?.user_id, user_name: data.data?.user_name },
      status: await getUpstoxStatus(),
    };
  } catch (err) {
    await saveTokenMetadata('network_error');
    return {
      ok: false,
      reason: `Network error reaching Upstox: ${(err as Error).message}`,
      status: await getUpstoxStatus(),
    };
  }
}

/** Fetch read-only live LTP quotes from Upstox v2 (optionally scoped to tracked symbols). */
export async function fetchUpstoxLiveLtps(symbols?: string[]): Promise<Record<string, number> | null> {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) return null;
  const targets =
    symbols && symbols.length > 0 ? NSE_UNIVERSE.filter((i) => symbols.includes(i.symbol)) : NSE_UNIVERSE;
  if (!targets.length) return null;
  const keys = targets.map((i) => i.instrument_key).join(',');
  const url = `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${encodeURIComponent(keys)}`;
  try {
    const resp = await fetch(url, {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { data?: Record<string, { last_price?: number; instrument_token?: string }> };
    if (!json.data) return null;
    const map: Record<string, number> = {};
    for (const entry of Object.values(json.data)) {
      const match = targets.find((i) => i.instrument_key === entry.instrument_token);
      if (match && typeof entry.last_price === 'number' && entry.last_price > 0) {
        map[match.symbol] = entry.last_price;
      }
    }
    return Object.keys(map).length > 0 ? map : null;
  } catch {
    return null;
  }
}

/** Check Upstox v3 Market Data Feed WebSocket authorization endpoint (read-only). */
export async function authorizeUpstoxWsFeedV3(): Promise<{ ok: boolean; authorized_redirect_uri?: string; reason?: string }> {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) {
    return { ok: false, reason: 'Upstox access token is missing or expired.' };
  }
  try {
    const resp = await fetch('https://api.upstox.com/v3/feed/market-data-feed/authorize', {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(6000),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      status?: string;
      data?: { authorized_redirect_uri?: string; authorizedRedirectUri?: string };
      errors?: Array<{ message?: string }>;
    };
    const uri = json.data?.authorized_redirect_uri || json.data?.authorizedRedirectUri;
    if (!resp.ok || !uri) {
      return { ok: false, reason: json.errors?.[0]?.message || `HTTP ${resp.status}` };
    }
    return { ok: true, authorized_redirect_uri: uri };
  } catch (err) {
    return { ok: false, reason: (err as Error).message };
  }
}

/** Fetch read-only intraday 1m/30m candles from Upstox v2 and optionally aggregate 1m->5m. */
export async function fetchUpstoxIntradayCandles(instrumentKey: string): Promise<Candle[] | null> {
  if (!runtimeAccessToken || decodeJwtMeta(runtimeAccessToken).expired) return null;
  const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/1minute`;
  try {
    const resp = await fetch(url, {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { data?: { candles?: Array<[string, number, number, number, number, number]> } };
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length < 10) return null;
    const chron = [...raw].reverse();
    const out: Candle[] = [];
    for (let i = 0; i < chron.length; i += 5) {
      const slice = chron.slice(i, i + 5);
      if (!slice.length) continue;
      const t = slice[0][0].includes('T') ? slice[0][0].split('T')[1].slice(0, 5) : slice[0][0].slice(0, 5);
      out.push({
        time: t,
        open: slice[0][1],
        high: Math.max(...slice.map((c) => c[2])),
        low: Math.min(...slice.map((c) => c[3])),
        close: slice[slice.length - 1][4],
        volume: slice.reduce((acc, c) => acc + c[5], 0),
      });
    }
    return out.length >= 6 ? out : null;
  } catch {
    return null;
  }
}
