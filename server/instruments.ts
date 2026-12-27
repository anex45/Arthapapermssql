export interface InstrumentDef {
  symbol: string;
  name: string;
  sector: string;
  instrument_key: string;
  base_price: number;
  volatility: number;
  avg_volume: number;
}

export interface Candle {
  time: string;
  date?: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketWindow {
  start_date: string;
  end_date: string;
  market_days: number;
  dates: string[];
  label: string;
}

export interface MarketWindowInput {
  market_days?: unknown;
  start_date?: unknown;
  end_date?: unknown;
  fallback_days?: number;
  fallback_end_date?: string;
  resolved_dates?: string[];
}

export const NSE_UNIVERSE: InstrumentDef[] = [
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', instrument_key: 'NSE_EQ|INE002A01018', base_price: 2486.0, volatility: 0.0024, avg_volume: 62000 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', sector: 'Banking', instrument_key: 'NSE_EQ|INE040A01034', base_price: 1692.0, volatility: 0.0022, avg_volume: 94000 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', sector: 'Banking', instrument_key: 'NSE_EQ|INE090A01021', base_price: 1278.0, volatility: 0.0026, avg_volume: 88000 },
  { symbol: 'INFY', name: 'Infosys Ltd', sector: 'IT', instrument_key: 'NSE_EQ|INE009A01021', base_price: 1894.0, volatility: 0.0025, avg_volume: 54000 },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'IT', instrument_key: 'NSE_EQ|INE467B01029', base_price: 4148.0, volatility: 0.0020, avg_volume: 28000 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'PSU Bank', instrument_key: 'NSE_EQ|INE062A01020', base_price: 836.0, volatility: 0.0031, avg_volume: 112000 },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd', sector: 'Auto', instrument_key: 'NSE_EQ|INE155A01022', base_price: 924.0, volatility: 0.0034, avg_volume: 98000 },
  { symbol: 'AXISBANK', name: 'Axis Bank Ltd', sector: 'Banking', instrument_key: 'NSE_EQ|INE238A01034', base_price: 1164.0, volatility: 0.0027, avg_volume: 71000 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd', sector: 'Telecom', instrument_key: 'NSE_EQ|INE397D01024', base_price: 1612.0, volatility: 0.0023, avg_volume: 49000 },
  { symbol: 'ITC', name: 'ITC Ltd', sector: 'FMCG', instrument_key: 'NSE_EQ|INE154A01025', base_price: 478.0, volatility: 0.0019, avg_volume: 145000 },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd', sector: 'FMCG', instrument_key: 'NSE_EQ|INE030A01027', base_price: 2385.0, volatility: 0.0018, avg_volume: 32000 },
  { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', instrument_key: 'NSE_EQ|INE237A01028', base_price: 1794.0, volatility: 0.0024, avg_volume: 51000 },
  { symbol: 'LT', name: 'Larsen & Toubro Ltd', sector: 'Infra', instrument_key: 'NSE_EQ|INE018A01030', base_price: 3560.0, volatility: 0.0023, avg_volume: 27000 },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Ind.', sector: 'Pharma', instrument_key: 'NSE_EQ|INE044A01036', base_price: 1842.0, volatility: 0.0022, avg_volume: 34000 },
  { symbol: 'WIPRO', name: 'Wipro Ltd', sector: 'IT', instrument_key: 'NSE_EQ|INE075A01022', base_price: 542.0, volatility: 0.0028, avg_volume: 86000 },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd', sector: 'NBFC', instrument_key: 'NSE_EQ|INE296A01024', base_price: 6890.0, volatility: 0.0031, avg_volume: 22000 },
  { symbol: 'MARUTI', name: 'Maruti Suzuki India', sector: 'Auto', instrument_key: 'NSE_EQ|INE585B01010', base_price: 11420.0, volatility: 0.0024, avg_volume: 14000 },
  { symbol: 'ASIANPAINT', name: 'Asian Paints Ltd', sector: 'Consumer', instrument_key: 'NSE_EQ|INE021A01026', base_price: 2492.0, volatility: 0.0021, avg_volume: 29000 },
];

export type ReplayScenario = 'trending_bull' | 'trending_bear' | 'choppy_range' | 'breakout_rally';

export interface ReplayScenarioMeta {
  id: ReplayScenario;
  label: string;
  description: string;
  session_date: string;
}

export const REPLAY_SCENARIOS: ReplayScenarioMeta[] = [
  { id: 'trending_bull', label: 'Trending Bull Session', description: 'Clean ORB breakout with rising institutional RVOL and steady VWAP support.', session_date: 'Simulated · Bull Trend' },
  { id: 'breakout_rally', label: 'High-Volatility Breakout', description: 'Sharp mid-morning expansion favoring momentum RVOL breakouts and trailing stops.', session_date: 'Simulated · High Volatility' },
  { id: 'trending_bear', label: 'Trending Bear Session', description: 'Consistent selling below VWAP ideal for testing intraday SHORT strategies.', session_date: 'Simulated · Bear Trend' },
  { id: 'choppy_range', label: 'Choppy Sideways Day', description: 'Low-ADX mean-reverting range designed to verify regime filters & kill switches.', session_date: 'Simulated · Choppy Range' },
];

const MAX_MARKET_DAYS = 60;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const s = value.trim();
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function parseUtcDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

function formatUtcDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Current date in IST (Asia/Kolkata) formatted as YYYY-MM-DD. */
export function getIstTodayString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

// Upstox NSE Market Calendar Registry (populated from /v2/market/holidays)
let upstoxClosedDates = new Set<string>();
let upstoxSpecialOpenDates = new Set<string>();
let upstoxHolidayDescriptions = new Map<string, string>();
let upstoxHolidaysSyncedAt = 0;

export function setUpstoxMarketCalendar(
  closedDates: Iterable<string>,
  specialOpenDates: Iterable<string> = [],
  descriptions?: Record<string, string>
): void {
  upstoxClosedDates = new Set(Array.from(closedDates).filter((d) => isValidDateString(d)));
  upstoxSpecialOpenDates = new Set(Array.from(specialOpenDates).filter((d) => isValidDateString(d)));
  upstoxHolidayDescriptions = new Map(Object.entries(descriptions || {}));
  upstoxHolidaysSyncedAt = Date.now();
}

export function getUpstoxCalendarInfo() {
  return {
    synced: upstoxHolidaysSyncedAt > 0,
    synced_at: upstoxHolidaysSyncedAt ? new Date(upstoxHolidaysSyncedAt).toISOString() : '',
    closed_count: upstoxClosedDates.size,
    special_open_count: upstoxSpecialOpenDates.size,
    descriptions: Object.fromEntries(upstoxHolidayDescriptions.entries()),
  };
}

/** Returns true when NSE is open according to Upstox holiday/special-session calendar (fallback Mon-Fri). */
export function isMarketDay(d: Date): boolean {
  const dateStr = formatUtcDate(d);
  if (upstoxClosedDates.has(dateStr)) return false;
  if (upstoxSpecialOpenDates.has(dateStr)) return true;
  const day = d.getUTCDay();
  return day !== 0 && day !== 6;
}

export function getLatestMarketDay(refDateStr?: string): string {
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

/** Returns the last `count` NSE trading dates (oldest → newest), clamped to [1, 60]. */
export function getLastMarketDays(count: number, endDateStr?: string): string[] {
  const clamped = Math.max(1, Math.min(MAX_MARKET_DAYS, Math.floor(Number.isFinite(count) ? count : 1)));
  const d = parseUtcDate(getLatestMarketDay(endDateStr));
  const dates: string[] = [];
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

/** Returns NSE trading dates within [startDateStr, endDateStr] inclusive; rejects From > To. */
export function getMarketDaysInRange(startDateStr: string, endDateStr: string): string[] {
  const todayStr = getIstTodayString();
  const a = isValidDateString(startDateStr) ? startDateStr.trim() : getLatestMarketDay();
  const rawB = isValidDateString(endDateStr) ? endDateStr.trim() : a;
  const b = rawB > todayStr ? todayStr : rawB;

  if (a > todayStr) {
    const err = new Error('From date cannot be in the future.');
    (err as { status?: number }).status = 400;
    throw err;
  }
  if (a > b) {
    const err = new Error('Invalid date range: From date must be on or before To date.');
    (err as { status?: number }).status = 400;
    throw err;
  }

  const start = parseUtcDate(a);
  const end = parseUtcDate(b);
  const maxCalendarDays = MAX_MARKET_DAYS * 3;
  const cursor = new Date(end.getTime());
  const out: string[] = [];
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
    (err as { status?: number }).status = 400;
    throw err;
  }
  return out.reverse();
}

export function formatMarketWindowLabel(dates: string[]): string {
  if (!dates.length) return getLatestMarketDay();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (dates.length === 1) return `${last} (1 trading day)`;
  return `${first} → ${last} (${dates.length} trading days)`;
}

export function resolveMarketWindow(input?: MarketWindowInput): MarketWindow {
  const todayStr = getIstTodayString();
  const hasStart = isValidDateString(input?.start_date);
  const hasEnd = isValidDateString(input?.end_date);
  const startStr = hasStart ? String(input!.start_date).trim() : '';
  const rawEndStr = hasEnd ? String(input!.end_date).trim() : '';

  if (startStr && startStr > todayStr) {
    const err = new Error('From date cannot be in the future.');
    (err as { status?: number }).status = 400;
    throw err;
  }
  if (rawEndStr && rawEndStr > todayStr) {
    const err = new Error('To date cannot be in the future.');
    (err as { status?: number }).status = 400;
    throw err;
  }
  const endStr = rawEndStr;
  if (startStr && endStr && startStr > endStr) {
    const err = new Error('Invalid date range: From date must be on or before To date.');
    (err as { status?: number }).status = 400;
    throw err;
  }

  const rawDays = input?.market_days !== undefined && input?.market_days !== null && input?.market_days !== ''
    ? Number(input.market_days)
    : undefined;
  const validDays = rawDays !== undefined && Number.isFinite(rawDays) && rawDays >= 1 ? Math.floor(rawDays) : undefined;

  let dates: string[];
  if (Array.isArray(input?.resolved_dates) && input!.resolved_dates.length > 0) {
    const clean = Array.from(
      new Set(input!.resolved_dates.filter((d) => isValidDateString(d)))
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
    label: formatMarketWindowLabel(dates),
  };
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Generate a realistic 72-bar 5-minute NSE intraday session (09:15 to 15:10 IST) seeded by market date. */
export function generateSessionCandles(
  inst: InstrumentDef,
  scenario: ReplayScenario = 'trending_bull',
  marketDate?: string,
  startPriceOverride?: number,
  includeDateInTime = false
): Candle[] {
  const tradeDate = isValidDateString(marketDate) ? marketDate.trim() : getLatestMarketDay();
  const seedKey = `${inst.symbol}:${scenario}:${tradeDate}`;
  const rand = seededRandom(hashString(seedKey));
  const bars = 72; // 09:15 -> 15:10 IST in 5m candles
  const candles: Candle[] = [];
  let price = startPriceOverride && Number.isFinite(startPriceOverride) && startPriceOverride > 5
    ? startPriceOverride * (0.9965 + rand() * 0.007)
    : inst.base_price * (0.985 + rand() * 0.03);

  const tick = (v: number) => Math.round(v / 0.05) * 0.05;
  const r2 = (v: number) => Math.round(v * 100) / 100;

  // Symbol-specific and day-specific slight affinity so rankings and dates differ naturally
  const symbolBias = (hashString(inst.symbol) % 7) / 10 - 0.15;
  const dayFactor = 0.72 + ((hashString(`${tradeDate}:${inst.symbol}`) % 65) / 100);
  const dayDriftNudge = (((hashString(tradeDate) % 11) - 5) / 10000) * 0.8;

  for (let i = 0; i < bars; i++) {
    const minutes = 9 * 60 + 15 + i * 5;
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const hhmm = `${hh}:${mm}`;
    const time = includeDateInTime ? `${tradeDate} ${hhmm}` : hhmm;

    let drift = 0;
    let volMult = 1.0;

    if (scenario === 'trending_bull') {
      drift = (i < 4 ? 0.0004 : i < 36 ? 0.00055 + symbolBias * 0.0004 : 0.00025) * dayFactor + dayDriftNudge;
      volMult = i < 6 ? 1.8 : i >= 4 && i <= 18 ? 1.45 : i >= 54 ? 1.3 : 0.9;
    } else if (scenario === 'trending_bear') {
      drift = (i < 4 ? -0.0003 : i < 40 ? -0.00055 - Math.abs(symbolBias) * 0.00025 : -0.0002) * dayFactor + dayDriftNudge;
      volMult = i < 6 ? 1.9 : i >= 6 && i <= 20 ? 1.5 : 0.95;
    } else if (scenario === 'breakout_rally') {
      drift = (i < 10 ? (i % 2 === 0 ? 0.0003 : -0.00025) : i < 34 ? 0.00095 + symbolBias * 0.0003 : -0.0001) * dayFactor + dayDriftNudge;
      volMult = i >= 10 && i <= 26 ? 2.1 : i < 6 ? 1.5 : 0.85;
    } else {
      // choppy_range
      drift = Math.sin(i * 0.45 + (hashString(tradeDate) % 6)) * 0.00055 * dayFactor + dayDriftNudge * 0.5;
      volMult = 0.72 + (rand() * 0.35);
    }

    const noise = (rand() - 0.49) * inst.volatility * (scenario === 'breakout_rally' ? 1.3 : 1.0);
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
      open: r2(open),
      high: r2(high),
      low: r2(low),
      close: r2(close),
      volume,
    });
    price = close;
  }
  return candles;
}

/** Generate continuous multi-day 5m candles across a weekday market window with small overnight gaps. */
export function generateMultiDayCandles(
  inst: InstrumentDef,
  scenario: ReplayScenario = 'trending_bull',
  window?: MarketWindow
): Candle[] {
  const resolved = window && window.dates.length ? window : resolveMarketWindow({ market_days: 1 });
  const multiDay = resolved.dates.length > 1;
  const all: Candle[] = [];
  let prevClose: number | undefined;
  for (const tradeDate of resolved.dates) {
    const dayBars = generateSessionCandles(inst, scenario, tradeDate, prevClose, multiDay);
    if (dayBars.length) {
      prevClose = dayBars[dayBars.length - 1].close;
      all.push(...dayBars);
    }
  }
  return all;
}

export function findInstrument(symbol: string): InstrumentDef | undefined {
  return NSE_UNIVERSE.find((i) => i.symbol.toUpperCase() === symbol.toUpperCase());
}
