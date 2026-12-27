import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Copy,
  FileCode2,
  LucideAngularModule,
  Play,
  Plus,
  Save,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import {
  formatCalendarSource,
  getIstTodayString,
  validateFromDateChange,
  validateRangeBeforeSubmit,
  validateToDateChange,
  type TradingDaysResponse,
} from '../../utils/market-dates';
import type { MarketWindowMetaDto, OverviewPayload } from '../../models/trading.models';

interface CustomStrategyMetrics {
  total_trades: number;
  wins: number;
  losses: number;
  win_rate: number;
  net_pnl: number;
  gross_pnl: number;
  total_charges: number;
  profit_factor: number;
  expectancy: number;
  max_drawdown: number;
  return_pct: number;
}

interface CustomStrategyRecord {
  id: number;
  name: string;
  description: string;
  symbol_default: string;
  code: string;
  is_active: boolean;
  last_result: {
    symbol?: string;
    scenario?: string;
    market_window?: MarketWindowMetaDto;
    ran_at?: string;
    metrics?: CustomStrategyMetrics;
  } | null;
  created_at: string;
  updated_at: string;
}

interface BuiltinScript {
  filename: string;
  title: string;
  category: string;
  description: string;
  code: string;
  lines: number;
  readonly: boolean;
}

interface CustomRunOutput {
  valid: boolean;
  errors?: string[];
  symbol?: string;
  market_window?: MarketWindowMetaDto;
  stdout?: string;
  signal_count?: number;
  trades?: Array<{
    symbol: string;
    direction: string;
    entry_time: string;
    exit_time: string;
    entry_price: number;
    exit_price: number;
    qty: number;
    gross_pnl: number;
    total_charges: number;
    net_pnl: number;
    exit_reason: string;
    reason: string;
  }>;
  equity_curve?: Array<{ index: number; time: string; equity: number }>;
  metrics?: CustomStrategyMetrics;
}

@Component({
  selector: 'app-custom-strategies-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './custom-strategies-view.component.html',
})
export class CustomStrategiesViewComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly AlertTriangleIcon = AlertTriangle;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly Code2Icon = Code2;
  readonly CopyIcon = Copy;
  readonly FileCode2Icon = FileCode2;
  readonly PlayIcon = Play;
  readonly PlusIcon = Plus;
  readonly SaveIcon = Save;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly TerminalIcon = Terminal;
  readonly Trash2Icon = Trash2;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  subMode: 'custom' | 'builtin' = 'custom';
  loadingList = true;
  strategies: CustomStrategyRecord[] = [];
  starterTemplate = '';
  selectedId: number | null = null;

  name = 'EMA + VWAP Momentum';
  description = 'Long above VWAP when EMA9 > EMA21 and RSI 52-72';
  symbolDefault = 'RELIANCE';
  code = '';

  readonly marketDayPresets = [1, 3, 5, 10, 20];
  readonly todayDate = getIstTodayString();
  runSymbol = 'RELIANCE';
  runScenario: OverviewPayload['replay']['scenario'] = 'trending_bull';
  marketDays = 5;
  startDate = '';
  endDate = '';
  resolvedDates: TradingDaysResponse | null = null;
  resolvingDates = false;
  capital = '10000';
  leverage = 5;
  trailing = true;

  saving = false;
  running = false;
  validationErrors: string[] = [];
  runResult: CustomRunOutput | null = null;

  scripts: BuiltinScript[] = [];
  loadingScripts = true;
  selectedScriptFile = 'common.py';

  ngOnInit(): void {
    if (this.overview) {
      this.runScenario = this.overview.replay.scenario || 'trending_bull';
      this.endDate = this.overview.replay.end_date || '';
      this.capital = String(this.overview.config.capital_per_stock || 10000);
      this.leverage = Number(this.overview.config.leverage || 5);
    }
    void this.fetchUpstoxDates(false);
    void this.loadCustomStrategies();
    void this.loadBuiltinScripts();
  }

  sourceLabel(src?: string): string {
    return formatCalendarSource(src);
  }

  onStartDateChange(nextVal: string): void {
    const res = validateFromDateChange(nextVal, this.endDate, this.todayDate);
    this.startDate = res.from;
    this.endDate = res.to;
    if (res.error) {
      this.resolvedDates = null;
      this.toast.emit({ msg: res.error, isError: true });
      return;
    }
    void this.fetchUpstoxDates(false);
  }

  onEndDateChange(nextVal: string): void {
    const res = validateToDateChange(this.startDate, nextVal, this.todayDate);
    this.startDate = res.from;
    this.endDate = res.to;
    if (res.error) {
      this.resolvedDates = null;
      this.toast.emit({ msg: res.error, isError: true });
      return;
    }
    void this.fetchUpstoxDates(false);
  }

  clearDates(): void {
    this.startDate = '';
    this.endDate = '';
    void this.fetchUpstoxDates(false);
  }

  selectMarketDays(days: number): void {
    this.marketDays = days;
    this.startDate = '';
    void this.fetchUpstoxDates(false);
  }

  async fetchUpstoxDates(applyToInputs = true): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
      this.resolvedDates = null;
      if (applyToInputs && check.error) this.toast.emit({ msg: check.error, isError: true });
      return;
    }
    this.resolvingDates = true;
    try {
      const params = new URLSearchParams();
      if (!(check.from && check.to)) params.set('days', String(this.marketDays));
      if (check.from) params.set('from', check.from);
      if (check.to) params.set('to', check.to);
      const res = await this.api.request<TradingDaysResponse>(`/api/upstox/trading-days?${params.toString()}`);
      this.resolvedDates = res;
      if (applyToInputs) {
        this.startDate = res.start_date;
        this.endDate = res.end_date;
        this.marketDays = res.market_days;
        this.toast.emit({ msg: `Fetched ${res.label} via ${formatCalendarSource(res.calendar_source)}.` });
      }
    } catch (err) {
      this.resolvedDates = null;
      if (applyToInputs) this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.resolvingDates = false;
    }
  }

  get codeLineCount(): number {
    return this.code.split('\n').length;
  }

  get activeBuiltin(): BuiltinScript | null {
    return this.scripts.find((s) => s.filename === this.selectedScriptFile) || this.scripts[0] || null;
  }

  get activeBuiltinLines(): string[] {
    return this.activeBuiltin ? this.activeBuiltin.code.split('\n') : [];
  }

  get equitySvg(): { line: string; area: string; zeroY: number; minVal: number; maxVal: number } {
    const pts = this.runResult?.equity_curve || [];
    const w = 640;
    const h = 175;
    const padX = 14;
    const padY = 14;
    if (pts.length === 0) return { line: '', area: '', zeroY: h - padY, minVal: 0, maxVal: 0 };
    const vals = pts.map((p) => p.equity);
    const minVal = Math.min(0, ...vals);
    const maxVal = Math.max(0, ...vals, minVal + 10);
    const range = maxVal - minVal || 1;
    const coords = pts.map((p, idx) => ({
      x: pts.length === 1 ? w / 2 : padX + (idx / (pts.length - 1)) * (w - padX * 2),
      y: h - padY - ((p.equity - minVal) / range) * (h - padY * 2),
    }));
    const zeroY = h - padY - ((0 - minVal) / range) * (h - padY * 2);
    const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const area =
      coords.length > 1
        ? `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`
        : '';
    return { line, area, zeroY, minVal, maxVal };
  }

  async loadCustomStrategies(selectId?: number): Promise<void> {
    this.loadingList = true;
    try {
      const res = await this.api.request<{ strategies: CustomStrategyRecord[]; starter_template: string }>(
        '/api/strategy/custom'
      );
      this.strategies = res.strategies;
      this.starterTemplate = res.starter_template;

      if (selectId) {
        const found = res.strategies.find((s) => s.id === selectId);
        if (found) {
          this.applyStrategyRecord(found);
          return;
        }
      }

      if (res.strategies.length > 0 && this.selectedId === null && !this.code) {
        this.applyStrategyRecord(res.strategies[0]);
      } else if (!this.code && res.starter_template) {
        this.code = res.starter_template;
      }
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.loadingList = false;
    }
  }

  async loadBuiltinScripts(): Promise<void> {
    this.loadingScripts = true;
    try {
      const res = await this.api.request<{ scripts: BuiltinScript[] }>('/api/strategy/scripts');
      this.scripts = res.scripts;
      if (res.scripts.length > 0 && !res.scripts.some((s) => s.filename === this.selectedScriptFile)) {
        this.selectedScriptFile = res.scripts[0].filename;
      }
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.loadingScripts = false;
    }
  }

  private applyStrategyRecord(s: CustomStrategyRecord): void {
    this.selectedId = s.id;
    this.name = s.name;
    this.description = s.description;
    this.symbolDefault = s.symbol_default;
    this.runSymbol = s.symbol_default;
    this.code = s.code;
  }

  handleSelectStrategy(s: CustomStrategyRecord): void {
    this.applyStrategyRecord(s);
    this.validationErrors = [];
    this.runResult = null;
  }

  handleNewDraft(): void {
    this.selectedId = null;
    this.name = 'Custom Intraday Strategy';
    this.description = '';
    this.symbolDefault = 'RELIANCE';
    this.runSymbol = 'RELIANCE';
    this.code = this.starterTemplate || this.code;
    this.validationErrors = [];
    this.runResult = null;
  }

  onDefaultSymbolChange(sym: string): void {
    this.symbolDefault = sym;
    this.runSymbol = sym;
  }

  async handleSave(): Promise<number | null> {
    this.saving = true;
    this.validationErrors = [];
    try {
      if (this.selectedId) {
        const res = await this.api.request<{ strategy: CustomStrategyRecord }>(
          `/api/strategy/custom/${this.selectedId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              name: this.name,
              description: this.description,
              symbol_default: this.symbolDefault,
              code: this.code,
            }),
          }
        );
        await this.loadCustomStrategies(res.strategy.id);
        this.toast.emit({ msg: `Updated "${res.strategy.name}" in MSSQL.` });
        return res.strategy.id;
      } else {
        const res = await this.api.request<{ strategy: CustomStrategyRecord }>('/api/strategy/custom', {
          method: 'POST',
          body: JSON.stringify({
            name: this.name,
            description: this.description,
            symbol_default: this.symbolDefault,
            code: this.code,
          }),
        });
        await this.loadCustomStrategies(res.strategy.id);
        this.toast.emit({ msg: `Saved new custom Python strategy "${res.strategy.name}".` });
        return res.strategy.id;
      }
    } catch (err) {
      const msg = (err as Error).message;
      this.validationErrors = [msg];
      this.toast.emit({ msg, isError: true });
      return null;
    } finally {
      this.saving = false;
    }
  }

  async handleDelete(id: number, stratName: string): Promise<void> {
    try {
      await this.api.request(`/api/strategy/custom/${id}`, { method: 'DELETE' });
      if (this.selectedId === id) {
        this.selectedId = null;
        this.name = 'Custom Intraday Strategy';
        this.description = '';
        this.code = this.starterTemplate;
        this.runResult = null;
      }
      await this.loadCustomStrategies();
      this.toast.emit({ msg: `Deleted "${stratName}".` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handlePreviewRun(): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
      this.toast.emit({ msg: check.error || 'Invalid date range cleared.', isError: true });
      return;
    }
    this.running = true;
    this.validationErrors = [];
    try {
      const res = await this.api.request<CustomRunOutput>('/api/strategy/custom/preview', {
        method: 'POST',
        body: JSON.stringify({
          code: this.code,
          symbol: this.runSymbol,
          scenario: this.runScenario,
          market_days: check.from && check.to ? undefined : this.marketDays,
          start_date: check.from || undefined,
          end_date: check.to || undefined,
          capital: Number(this.capital) || 10000,
          leverage: this.leverage,
          slippage_bps: this.overview.config.paper_slippage_bps,
          trailing_enabled: this.trailing,
        }),
      });
      this.runResult = res;
      if (!res.valid) {
        this.validationErrors = res.errors || ['Strategy failed sandbox checks.'];
        this.toast.emit({ msg: res.errors?.[0] || 'Strategy error.', isError: true });
      } else if (res.metrics) {
        this.toast.emit({
          msg: `Tested on ${this.runSymbol} (${res.market_window?.label || `${this.marketDays}d`}): ${res.metrics.total_trades} trades, net ₹${res.metrics.net_pnl.toFixed(2)}.`,
        });
      }
    } catch (err) {
      const msg = (err as Error).message;
      this.validationErrors = [msg];
      this.toast.emit({ msg, isError: true });
    } finally {
      this.running = false;
    }
  }

  async handleSaveAndRun(): Promise<void> {
    const check = validateRangeBeforeSubmit(this.startDate, this.endDate, this.todayDate);
    if (!check.valid) {
      this.startDate = check.from;
      this.endDate = check.to;
      this.toast.emit({ msg: check.error || 'Invalid date range cleared.', isError: true });
      return;
    }
    const savedId = await this.handleSave();
    if (!savedId) return;
    this.running = true;
    this.validationErrors = [];
    try {
      const res = await this.api.request<CustomRunOutput & { strategy: CustomStrategyRecord }>(
        `/api/strategy/custom/${savedId}/run`,
        {
          method: 'POST',
          body: JSON.stringify({
            symbol: this.runSymbol,
            scenario: this.runScenario,
            market_days: check.from && check.to ? undefined : this.marketDays,
            start_date: check.from || undefined,
            end_date: check.to || undefined,
            capital: Number(this.capital) || 10000,
            leverage: this.leverage,
            slippage_bps: this.overview.config.paper_slippage_bps,
            trailing_enabled: this.trailing,
          }),
        }
      );
      this.runResult = res;
      this.strategies = this.strategies.map((item) => (item.id === savedId ? res.strategy : item));
      if (res.metrics) {
        this.toast.emit({
          msg: `Saved & ran on ${this.runSymbol} (${res.market_window?.label || `${this.marketDays}d`}): ${res.metrics.total_trades} trades, net ₹${res.metrics.net_pnl.toFixed(2)}.`,
        });
      }
    } catch (err) {
      const msg = (err as Error).message;
      this.validationErrors = [msg];
      this.toast.emit({ msg, isError: true });
    } finally {
      this.running = false;
    }
  }

  async copyBuiltinCode(): Promise<void> {
    const active = this.activeBuiltin;
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.code);
      this.toast.emit({ msg: `Copied python/${active.filename} to clipboard.` });
    } catch {
      this.toast.emit({ msg: 'Clipboard unavailable in browser context.', isError: true });
    }
  }
}
