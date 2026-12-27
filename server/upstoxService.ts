import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from './db.ts';
import { integrationState } from '../src/db/schema.ts';
import {
  NSE_UNIVERSE,
  getIstTodayString,
  getUpstoxCalendarInfo,
  isValidDateString,
  resolveMarketWindow,
  setUpstoxMarketCalendar,
  type Candle,
  type MarketWindow,
  type MarketWindowInput,
} from './instruments.ts';

// Strictly per-user DB-synced in-memory runtime credentials (never preloaded from server .env)
let runtimeAccessToken = '';
let runtimeApiKey = '';
let runtimeApiSecret = '';
let runtimeRedirectUri = '';

export function getUpstoxRuntimeAccessToken(): string {
  return runtimeAccessToken;
}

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
  replace?: boolean;
}) {
  if (input.replace) {
    runtimeAccessToken = typeof input.access_token === 'string' ? input.access_token.trim() : '';
    runtimeApiKey = typeof input.api_key === 'string' ? input.api_key.trim() : '';
    runtimeApiSecret = typeof input.api_secret === 'string' ? input.api_secret.trim() : '';
    runtimeRedirectUri = typeof input.redirect_uri === 'string' ? input.redirect_uri.trim() : '';
    await saveTokenMetadata(runtimeAccessToken ? 'synced_from_db' : 'not_configured');
    return getUpstoxStatus();
  }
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

export function hasActiveUpstoxToken(): boolean {
  return Boolean(runtimeAccessToken && !decodeJwtMeta(runtimeAccessToken).expired);
}

let holidaySyncPromise: Promise<void> | null = null;
const HOLIDAY_TTL_MS = 6 * 60 * 60 * 1000;
let lastHolidayFetchMs = 0;

/** Fetch official NSE trading holidays and special sessions directly from Upstox (/v2/market/holidays). */
export async function syncUpstoxHolidays(force = false): Promise<void> {
  if (!force && lastHolidayFetchMs > 0 && Date.now() - lastHolidayFetchMs < HOLIDAY_TTL_MS) {
    return;
  }
  if (holidaySyncPromise && !force) {
    return holidaySyncPromise;
  }
  holidaySyncPromise = (async () => {
    try {
      const headers: Record<string, string> = { accept: 'application/json' };
      if (runtimeAccessToken) {
        headers['Authorization'] = `Bearer ${runtimeAccessToken}`;
      }
      const resp = await fetch('https://api.upstox.com/v2/market/holidays', {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) return;
      const json = (await resp.json().catch(() => ({}))) as {
        status?: string;
        data?: Array<{
          date?: string;
          description?: string;
          holiday_type?: string;
          closed_exchanges?: string[];
          open_exchanges?: Array<{ exchange?: string }>;
        }>;
      };
      if (!Array.isArray(json.data)) return;
      const closed: string[] = [];
      const specialOpen: string[] = [];
      const descriptions: Record<string, string> = {};
      for (const item of json.data) {
        if (!isValidDateString(item.date)) continue;
        const closedEx = Array.isArray(item.closed_exchanges) ? item.closed_exchanges : [];
        const openEx = Array.isArray(item.open_exchanges)
          ? item.open_exchanges.map((o) => String(o?.exchange || '')).filter(Boolean)
          : [];
        if (closedEx.includes('NSE') && !openEx.includes('NSE')) {
          closed.push(item.date);
          descriptions[item.date] = `${item.description || 'Holiday'} (NSE Closed)`;
        } else if (item.holiday_type === 'SPECIAL_TIMING' || openEx.includes('NSE')) {
          specialOpen.push(item.date);
          descriptions[item.date] = `${item.description || 'Special Session'} (NSE Open)`;
        }
      }
      setUpstoxMarketCalendar(closed, specialOpen, descriptions);
      lastHolidayFetchMs = Date.now();
    } catch {
      // Non-fatal; weekday fallback remains active if Upstox holidays endpoint is unreachable
    } finally {
      holidaySyncPromise = null;
    }
  })();
  return holidaySyncPromise;
}

const histCandleCache = new Map<string, { ts: number; candles: Candle[] }>();
const HIST_CACHE_TTL_MS = 5 * 60 * 1000;

function addCalendarDays(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/** Fetch actual NSE trading dates from Upstox historical daily candles (+ live intraday if today), backed by Upstox holidays. */
export async function fetchUpstoxTradingDates(
  input?: MarketWindowInput
): Promise<{
  window: MarketWindow;
  calendar_source: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback';
}> {
  await syncUpstoxHolidays();

  const todayIst = getIstTodayString();
  const hasStart = isValidDateString(input?.start_date);
  const hasEnd = isValidDateString(input?.end_date);
  const startStr = hasStart ? String(input!.start_date).trim() : '';
  const rawEndStr = hasEnd ? String(input!.end_date).trim() : '';

  if (startStr && startStr > todayIst) {
    const err = new Error('From date cannot be in the future.');
    (err as { status?: number }).status = 400;
    throw err;
  }
  if (rawEndStr && rawEndStr > todayIst) {
    const err = new Error('To date cannot be in the future.');
    (err as { status?: number }).status = 400;
    throw err;
  }
  const endCap = rawEndStr || todayIst;
  if (startStr && endCap && startStr > endCap) {
    const err = new Error('Invalid date range: From date must be on or before To date.');
    (err as { status?: number }).status = 400;
    throw err;
  }

  const rawDays = input?.market_days !== undefined && input?.market_days !== null && input?.market_days !== ''
    ? Number(input.market_days)
    : undefined;
  const requestedDays =
    rawDays !== undefined && Number.isFinite(rawDays) && rawDays >= 1
      ? Math.max(1, Math.min(60, Math.floor(rawDays)))
      : (input?.fallback_days ? Math.max(1, Math.min(60, input.fallback_days)) : 1);

  if (hasActiveUpstoxToken()) {
    try {
      const benchKey = NSE_UNIVERSE[0].instrument_key;
      const lookbackFrom = startStr || addCalendarDays(endCap, -Math.max(20, requestedDays * 2 + 20));
      const dayUrl = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(benchKey)}/day/${endCap}/${lookbackFrom}`;
      const resp = await fetch(dayUrl, {
        headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
        signal: AbortSignal.timeout(7000),
      });
      const dateSet = new Set<string>();
      if (resp.ok) {
        const json = (await resp.json().catch(() => ({}))) as {
          data?: { candles?: Array<[string, number, number, number, number, number]> };
        };
        for (const c of json.data?.candles || []) {
          const d = typeof c?.[0] === 'string' ? c[0].slice(0, 10) : '';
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
              resolved_dates: sorted,
            }),
            calendar_source: 'upstox_historical',
          };
        }
        if (startStr && hasEnd) {
          const err = new Error(`No NSE trading days returned by Upstox between ${startStr} and ${endCap}.`);
          (err as { status?: number }).status = 400;
          throw err;
        }
      }
    } catch (err) {
      if (err && typeof err === 'object' && 'status' in err && (err as { status?: number }).status === 400) {
        throw err;
      }
    }
  }

  const window = resolveMarketWindow(input);
  const calInfo = getUpstoxCalendarInfo();
  return {
    window,
    calendar_source: calInfo.synced ? 'upstox_holidays' : 'weekday_fallback',
  };
}

/** Fetch read-only intraday 1m candles from Upstox v2 and aggregate 1m -> 5m. */
export async function fetchUpstoxIntradayCandles(instrumentKey: string): Promise<Candle[] | null> {
  if (!hasActiveUpstoxToken()) return null;
  const url = `https://api.upstox.com/v2/historical-candle/intraday/${encodeURIComponent(instrumentKey)}/1minute`;
  try {
    const resp = await fetch(url, {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { data?: { candles?: Array<[string, number, number, number, number, number]> } };
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length < 5) return null;
    const chron = [...raw].reverse();
    const out: Candle[] = [];
    for (let i = 0; i < chron.length; i += 5) {
      const slice = chron.slice(i, i + 5);
      if (!slice.length) continue;
      const rawTs = String(slice[0][0] || '');
      const d = rawTs.slice(0, 10);
      const t = rawTs.includes('T') ? rawTs.split('T')[1].slice(0, 5) : rawTs.slice(11, 16) || rawTs.slice(0, 5);
      out.push({
        time: t,
        date: isValidDateString(d) ? d : getIstTodayString(),
        open: slice[0][1],
        high: Math.max(...slice.map((c) => c[2])),
        low: Math.min(...slice.map((c) => c[3])),
        close: slice[slice.length - 1][4],
        volume: slice.reduce((acc, c) => acc + c[5], 0),
      });
    }
    return out.length >= 2 ? out : null;
  } catch {
    return null;
  }
}

async function fetchUpstoxChunk5m(
  instrumentKey: string,
  fromDate: string,
  toDate: string
): Promise<Array<{ date: string; hhmm: string; iso: string; open: number; high: number; low: number; close: number; volume: number }>> {
  // Try Upstox v3 native 5-minute historical endpoint first
  const v3Url = `https://api.upstox.com/v3/historical-candle/${encodeURIComponent(instrumentKey)}/minutes/5/${toDate}/${fromDate}`;
  try {
    const resp = await fetch(v3Url, {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9000),
    });
    if (resp.ok) {
      const json = (await resp.json()) as {
        data?: { candles?: Array<[string, number, number, number, number, number]> };
      };
      const raw = json.data?.candles;
      if (Array.isArray(raw) && raw.length > 0) {
        return [...raw]
          .reverse()
          .map((c) => {
            const iso = String(c[0] || '');
            const date = iso.slice(0, 10);
            const hhmm = iso.includes('T') ? iso.split('T')[1].slice(0, 5) : '09:15';
            return {
              date,
              hhmm,
              iso,
              open: Number(c[1]),
              high: Number(c[2]),
              low: Number(c[3]),
              close: Number(c[4]),
              volume: Number(c[5] || 0),
            };
          })
          .filter((c) => isValidDateString(c.date) && c.date >= fromDate && c.date <= toDate);
      }
    }
  } catch {
    // fall through to v2 1minute fallback
  }

  // Fallback to Upstox v2 1minute aggregated to 5m per date
  const v2Url = `https://api.upstox.com/v2/historical-candle/${encodeURIComponent(instrumentKey)}/1minute/${toDate}/${fromDate}`;
  try {
    const resp = await fetch(v2Url, {
      headers: { accept: 'application/json', Authorization: `Bearer ${runtimeAccessToken}` },
      signal: AbortSignal.timeout(9000),
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      data?: { candles?: Array<[string, number, number, number, number, number]> };
    };
    const raw = json.data?.candles;
    if (!Array.isArray(raw) || raw.length === 0) return [];
    const chron = [...raw].reverse();
    const buckets = new Map<string, Array<[string, number, number, number, number, number]>>();
    for (const bar of chron) {
      const iso = String(bar[0] || '');
      const d = iso.slice(0, 10);
      if (!isValidDateString(d) || d < fromDate || d > toDate) continue;
      const hm = iso.includes('T') ? iso.split('T')[1].slice(0, 5) : '09:15';
      const [hh, mm] = hm.split(':').map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
      const bucketMin = Math.floor(mm / 5) * 5;
      const key = `${d}T${String(hh).padStart(2, '0')}:${String(bucketMin).padStart(2, '0')}`;
      const list = buckets.get(key) || [];
      list.push(bar);
      buckets.set(key, list);
    }
    const out: Array<{ date: string; hhmm: string; iso: string; open: number; high: number; low: number; close: number; volume: number }> = [];
    for (const [key, slice] of Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      const [d, hm] = key.split('T');
      out.push({
        date: d,
        hhmm: hm,
        iso: key,
        open: Number(slice[0][1]),
        high: Math.max(...slice.map((c) => Number(c[2]))),
        low: Math.min(...slice.map((c) => Number(c[3]))),
        close: Number(slice[slice.length - 1][4]),
        volume: slice.reduce((acc, c) => acc + Number(c[5] || 0), 0),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** Fetch read-only 5m historical (+ today's intraday) candles from Upstox over [fromDate, toDate]. */
export async function fetchUpstoxHistorical5mCandles(
  instrumentKey: string,
  fromDate: string,
  toDate: string
): Promise<Candle[] | null> {
  if (!hasActiveUpstoxToken()) return null;
  if (!isValidDateString(fromDate) || !isValidDateString(toDate) || fromDate > toDate) return null;

  const cacheKey = `${instrumentKey}:${fromDate}:${toDate}`;
  const cached = histCandleCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < HIST_CACHE_TTL_MS) {
    return cached.candles;
  }

  const chunks: Array<{ from: string; to: string }> = [];
  let cursor = fromDate;
  while (cursor <= toDate && chunks.length < 6) {
    const candidateEnd = addCalendarDays(cursor, 24);
    const chunkEnd = candidateEnd < toDate ? candidateEnd : toDate;
    chunks.push({ from: cursor, to: chunkEnd });
    cursor = addCalendarDays(chunkEnd, 1);
  }

  const combined: Array<{ date: string; hhmm: string; open: number; high: number; low: number; close: number; volume: number }> = [];
  const seenKey = new Set<string>();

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
          volume: bar.volume,
        });
      }
    }
  }

  if (combined.length === 0) return null;
  combined.sort((a, b) => `${a.date} ${a.hhmm}`.localeCompare(`${b.date} ${b.hhmm}`));
  const uniqueDates = new Set(combined.map((c) => c.date));
  const multiDay = uniqueDates.size > 1;
  const candles: Candle[] = combined.map((c) => ({
    time: multiDay ? `${c.date} ${c.hhmm}` : c.hhmm,
    date: c.date,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume,
  }));

  if (histCandleCache.size > 200) {
    const firstKey = histCandleCache.keys().next().value;
    if (firstKey) histCandleCache.delete(firstKey);
  }
  histCandleCache.set(cacheKey, { ts: Date.now(), candles });
  return candles;
}
