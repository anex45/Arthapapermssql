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
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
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
  { id: 'trending_bull', label: 'Trending Bull Session', description: 'Clean ORB breakout with rising institutional RVOL and steady VWAP support.', session_date: 'Replay · Bull Trend' },
  { id: 'breakout_rally', label: 'High-Volatility Breakout', description: 'Sharp mid-morning expansion favoring momentum RVOL breakouts and trailing stops.', session_date: 'Replay · High Volatility' },
  { id: 'trending_bear', label: 'Trending Bear Session', description: 'Consistent selling below VWAP ideal for testing intraday SHORT strategies.', session_date: 'Replay · Bear Trend' },
  { id: 'choppy_range', label: 'Choppy Sideways Day', description: 'Low-ADX mean-reverting range designed to verify regime filters & kill switches.', session_date: 'Replay · Choppy Range' },
];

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

/** Generate a realistic 72-bar 5-minute NSE intraday session (09:15 to 15:15 IST). */
export function generateSessionCandles(
  inst: InstrumentDef,
  scenario: ReplayScenario = 'trending_bull'
): Candle[] {
  const rand = seededRandom(hashString(`${inst.symbol}:${scenario}`));
  const bars = 72; // 09:15 -> 15:15 IST in 5m candles
  const candles: Candle[] = [];
  let price = inst.base_price * (0.996 + rand() * 0.008);

  const tick = (v: number) => Math.round(v / 0.05) * 0.05;
  const r2 = (v: number) => Math.round(v * 100) / 100;

  // Symbol-specific slight affinity so rankings differ naturally
  const symbolBias = (hashString(inst.symbol) % 7) / 10 - 0.15;

  for (let i = 0; i < bars; i++) {
    const minutes = 9 * 60 + 15 + i * 5;
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    const time = `${hh}:${mm}`;

    let drift = 0;
    let volMult = 1.0;

    if (scenario === 'trending_bull') {
      drift = i < 4 ? 0.0004 : i < 36 ? 0.00055 + symbolBias * 0.0004 : 0.00025;
      volMult = i < 6 ? 1.8 : i >= 4 && i <= 18 ? 1.45 : i >= 54 ? 1.3 : 0.9;
    } else if (scenario === 'trending_bear') {
      drift = i < 4 ? -0.0003 : i < 40 ? -0.00055 - Math.abs(symbolBias) * 0.00025 : -0.0002;
      volMult = i < 6 ? 1.9 : i >= 6 && i <= 20 ? 1.5 : 0.95;
    } else if (scenario === 'breakout_rally') {
      drift = i < 10 ? (i % 2 === 0 ? 0.0003 : -0.00025) : i < 34 ? 0.00095 + symbolBias * 0.0003 : -0.0001;
      volMult = i >= 10 && i <= 26 ? 2.1 : i < 6 ? 1.5 : 0.85;
    } else {
      // choppy_range
      drift = Math.sin(i * 0.45) * 0.00055;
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

export function findInstrument(symbol: string): InstrumentDef | undefined {
  return NSE_UNIVERSE.find((i) => i.symbol.toUpperCase() === symbol.toUpperCase());
}
