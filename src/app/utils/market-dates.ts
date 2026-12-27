export interface TradingDaysResponse {
  start_date: string;
  end_date: string;
  market_days: number;
  dates: string[];
  label: string;
  calendar_source: 'upstox_historical' | 'upstox_holidays' | 'weekday_fallback';
  holidays_synced: boolean;
  holidays_synced_at: string;
}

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

export function validateFromDateChange(
  nextFrom: string,
  currentTo: string,
  today = getIstTodayString()
): { from: string; to: string; error?: string } {
  const from = (nextFrom || '').trim();
  const to = (currentTo || '').trim();
  if (!from) {
    return { from: '', to };
  }
  if (from > today) {
    return {
      from: '',
      to,
      error: 'Future date cleared — NSE has no future trading data.',
    };
  }
  if (to && from > to) {
    return {
      from,
      to: '',
      error: 'To date cleared — From date must be on or before To date.',
    };
  }
  return { from, to };
}

export function validateToDateChange(
  currentFrom: string,
  nextTo: string,
  today = getIstTodayString()
): { from: string; to: string; error?: string } {
  const from = (currentFrom || '').trim();
  const to = (nextTo || '').trim();
  if (!to) {
    return { from, to: '' };
  }
  if (to > today) {
    return {
      from,
      to: '',
      error: 'Future date cleared — NSE has no future trading data.',
    };
  }
  if (from && to < from) {
    return {
      from,
      to: '',
      error: 'To date cleared — To date must be on or after From date.',
    };
  }
  return { from, to };
}

export function validateRangeBeforeSubmit(
  fromRaw: string,
  toRaw: string,
  today = getIstTodayString()
): { valid: boolean; from: string; to: string; error?: string } {
  const from = (fromRaw || '').trim();
  const to = (toRaw || '').trim();
  if (from && from > today) {
    return { valid: false, from: '', to: '', error: 'From date cannot be in the future — dates cleared.' };
  }
  if (to && to > today) {
    return { valid: false, from: '', to: '', error: 'To date cannot be in the future — dates cleared.' };
  }
  if (from && to && from > to) {
    return {
      valid: false,
      from: '',
      to: '',
      error: 'Invalid date range: From date must be on or before To date — dates cleared.',
    };
  }
  return { valid: true, from, to };
}

export function formatCalendarSource(source?: string): string {
  if (source === 'upstox_historical') return 'Upstox Historical';
  if (source === 'upstox_holidays') return 'Upstox NSE Calendar';
  return 'Weekday Fallback';
}
