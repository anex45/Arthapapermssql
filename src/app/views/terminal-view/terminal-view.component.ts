import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Pause, Play, RefreshCw, StepForward } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { CandleChartComponent } from '../../components/candle-chart/candle-chart.component';
import { InrPipe } from '../../pipes/inr.pipe';
import {
  formatCalendarSource,
  getIstTodayString,
  validateFromDateChange,
  validateRangeBeforeSubmit,
  validateToDateChange,
} from '../../utils/market-dates';
import type { Candle, OverviewPayload, PaperPosition } from '../../models/trading.models';

@Component({
  selector: 'app-terminal-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, CandleChartComponent, InrPipe],
  templateUrl: './terminal-view.component.html',
})
export class TerminalViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly PauseIcon = Pause;
  readonly PlayIcon = Play;
  readonly RefreshCwIcon = RefreshCw;
  readonly StepForwardIcon = StepForward;

  @Input({ required: true }) overview!: OverviewPayload;
  @Input() initialSymbol?: string;
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  symbol = 'RELIANCE';
  candles: Candle[] = [];
  showVwap = true;
  showEma = true;
  showOrb = true;

  direction: 'BUY' | 'SHORT' = 'BUY';
  capitalInput = '10000';
  leverage = 5;
  targetNet = '100';
  stopLossPct = '0.45';
  submitting = false;

  readonly marketDayPresets = [1, 3, 5, 10, 20];
  readonly todayDate = getIstTodayString();
  marketDays = 1;
  startDate = '';
  endDate = '';
  syncingUpstox = false;

  private lastKey = '';
  private initializedConfig = false;

  ngOnInit(): void {
    if (this.initialSymbol) this.symbol = this.initialSymbol;
    if (this.overview && !this.initializedConfig) {
      this.initializedConfig = true;
      this.capitalInput = String(this.overview.config.capital_per_stock || 10000);
      this.leverage = Number(this.overview.config.leverage || 5);
      this.targetNet = String(this.overview.config.net_target_per_trade || 100);
      this.marketDays = this.overview.replay.market_days || 1;
      this.startDate = this.overview.replay.start_date || '';
      this.endDate = this.overview.replay.end_date || '';
    }
    void this.loadCandles();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialSymbol'] && this.initialSymbol && this.initialSymbol !== this.symbol) {
      this.symbol = this.initialSymbol;
      void this.loadCandles();
    }
    if (changes['overview'] && this.overview) {
      const r = this.overview.replay;
      const k = `${this.symbol}|${r.cursor}|${r.scenario}|${r.data_source}|${r.start_date}|${r.end_date}|${r.market_days}`;
      if (k !== this.lastKey) {
        this.lastKey = k;
        if (!this.startDate && r.start_date) this.startDate = r.start_date;
        if (!this.endDate && r.end_date) this.endDate = r.end_date;
        this.marketDays = r.market_days || this.marketDays;
        void this.loadCandles();
      }
    }
  }

  get calendarSourceLabel(): string {
    return formatCalendarSource(this.overview?.replay?.calendar_source);
  }

  onStartDateChange(nextVal: string): void {
    const res = validateFromDateChange(nextVal, this.endDate, this.todayDate);
    this.startDate = res.from;
    this.endDate = res.to;
    if (res.error) this.toast.emit({ msg: res.error, isError: true });
  }

  onEndDateChange(nextVal: string): void {
    const res = validateToDateChange(this.startDate, nextVal, this.todayDate);
    this.startDate = res.from;
    this.endDate = res.to;
    if (res.error) this.toast.emit({ msg: res.error, isError: true });
  }

  clearDates(): void {
    this.startDate = '';
    this.endDate = '';
  }

  onSymbolSelect(next: string): void {
    this.symbol = next;
    void this.loadCandles();
  }

  async loadCandles(): Promise<void> {
    try {
      const res = await this.api.request<{ candles: Candle[] }>(`/api/candles/${encodeURIComponent(this.symbol)}`);
      this.candles = res.candles || [];
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Failed to load candles', isError: true });
    }
  }

  get ltp(): number {
    return this.candles.length ? this.candles[this.candles.length - 1].close : 1000;
  }

  get openPos(): PaperPosition | null {
    return this.overview.positions.find((p) => p.symbol === this.symbol) || null;
  }

  get ticketCalc() {
    const ltp = this.ltp;
    const cap = Math.max(0, Number(this.capitalInput) || 0);
    const buyingPower = cap * this.leverage;
    const qty = Math.max(1, Math.floor(buyingPower / Math.max(ltp, 1)));
    const netGoal = Math.max(1, Number(this.targetNet) || 100);
    const slipBps = Number(this.overview.config.paper_slippage_bps || 5);
    const slPct = Math.max(0.1, Number(this.stopLossPct) || 0.45) / 100;

    const estExitForGoal = this.direction === 'BUY' ? ltp + (netGoal + 16) / qty : Math.max(1, ltp - (netGoal + 16) / qty);
    const buyP = this.direction === 'BUY' ? ltp : estExitForGoal;
    const sellP = this.direction === 'BUY' ? estExitForGoal : ltp;
    const buyT = buyP * qty;
    const sellT = sellP * qty;
    const totT = buyT + sellT;
    const brok = Math.min(20, buyT * 0.0003) + Math.min(20, sellT * 0.0003);
    const stt = sellT * 0.00025;
    const exch = totT * 0.0000297;
    const sebi = totT * 0.000001;
    const stamp = buyT * 0.00003;
    const gst = 0.18 * (brok + exch + sebi);
    const slip = totT * (slipBps / 10000);
    const totalCharges = brok + stt + exch + sebi + stamp + gst + slip;
    const grossNeeded = netGoal + totalCharges;

    const tick = (v: number) => Math.round(v * 20) / 20;
    const targetPrice = tick(this.direction === 'BUY' ? ltp + grossNeeded / qty : Math.max(0.5, ltp - grossNeeded / qty));
    const stopPrice = tick(this.direction === 'BUY' ? ltp * (1 - slPct) : ltp * (1 + slPct));
    const marginReq = (ltp * qty) / this.leverage;

    return {
      qty,
      marginReq,
      totalCharges,
      grossNeeded,
      targetPrice,
      stopPrice,
      breakevenPts: totalCharges / qty,
    };
  }

  async placeOrder(): Promise<void> {
    this.submitting = true;
    const calc = this.ticketCalc;
    try {
      await this.api.request('/api/paper/order', {
        method: 'POST',
        body: JSON.stringify({
          symbol: this.symbol,
          direction: this.direction,
          qty: calc.qty,
          leverage: this.leverage,
          stop_loss: calc.stopPrice,
          target_price: calc.targetPrice,
          strategy_tag: 'Manual Capital-Aware Bracket',
          rationale: `Manual ${this.direction} targeting ₹${this.targetNet} net after ~₹${calc.totalCharges.toFixed(2)} NSE fees/slippage.`,
        }),
      });
      this.refresh.emit();
      this.toast.emit({ msg: `Simulated ${this.direction} ${this.symbol} ×${calc.qty} placed (PAPER_TRADING_ONLY).` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Order failed', isError: true });
    } finally {
      this.submitting = false;
    }
  }

  async applyPresetDays(days: number): Promise<void> {
    this.marketDays = days;
    this.startDate = '';
    const check = validateRangeBeforeSubmit('', this.endDate, this.todayDate);
    if (!check.valid) {
      this.endDate = '';
      if (check.error) this.toast.emit({ msg: check.error, isError: true });
      return;
    }
    const body: Record<string, unknown> = {
      scenario: this.overview.replay.scenario,
      market_days: days,
      cursor: Math.min(24, days * 72),
    };
    if (check.to) body['end_date'] = check.to;
    try {
      const state = await this.api.request<OverviewPayload['replay']>('/api/replay/load', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      this.startDate = state.start_date;
      this.endDate = state.end_date;
      this.marketDays = state.market_days;
      this.refresh.emit();
      this.toast.emit({ msg: `Loaded ${state.window_label}.` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Failed to load market duration', isError: true });
    }
  }

  async applyDateRange(): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
      this.toast.emit({ msg: check.error || 'Invalid date range cleared.', isError: true });
      return;
    }
    const body: Record<string, unknown> = {
      scenario: this.overview.replay.scenario,
      cursor: 24,
    };
    if (check.from && check.to) {
      body['start_date'] = check.from;
      body['end_date'] = check.to;
    } else if (check.to) {
      body['end_date'] = check.to;
      body['market_days'] = this.marketDays;
    } else if (check.from) {
      body['start_date'] = check.from;
    } else {
      body['market_days'] = this.marketDays;
    }
    try {
      const state = await this.api.request<OverviewPayload['replay']>('/api/replay/load', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      this.startDate = state.start_date;
      this.endDate = state.end_date;
      this.marketDays = state.market_days;
      this.refresh.emit();
      this.toast.emit({ msg: `Loaded ${state.window_label}.` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Failed to apply date range', isError: true });
    }
  }

  async syncUpstoxRange(): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
      this.toast.emit({ msg: check.error || 'Invalid date range cleared.', isError: true });
      return;
    }
    this.syncingUpstox = true;
    try {
      const body: Record<string, unknown> = { market_days: this.marketDays };
      if (check.from) body['start_date'] = check.from;
      if (check.to) body['end_date'] = check.to;
      const res = await this.api.request<{ usedLive: boolean; message: string; state?: OverviewPayload['replay'] }>(
        '/api/upstox/sync-market',
        { method: 'POST', body: JSON.stringify(body) }
      );
      if (res.state) {
        this.startDate = res.state.start_date;
        this.endDate = res.state.end_date;
        this.marketDays = res.state.market_days;
      }
      this.refresh.emit();
      this.toast.emit({ msg: res.message, isError: !res.usedLive });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Upstox sync failed', isError: true });
    } finally {
      this.syncingUpstox = false;
    }
  }

  async reloadWindow(scenario: OverviewPayload['replay']['scenario'], cursor: number, msg: string): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
    }
    await this.replayAction(
      '/api/replay/load',
      {
        scenario,
        market_days: this.marketDays,
        start_date: check.from || undefined,
        end_date: check.to || undefined,
        cursor,
      },
      msg
    );
  }

  async replayAction(path: string, body?: Record<string, unknown>, msg?: string): Promise<void> {
    try {
      await this.api.request(path, { method: 'POST', body: JSON.stringify(body || {}) });
      this.refresh.emit();
      if (msg) this.toast.emit({ msg });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Replay action failed', isError: true });
    }
  }
}
