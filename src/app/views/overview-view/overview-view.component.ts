import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { ArrowRight, LucideAngularModule, Play, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { CandleChartComponent } from '../../components/candle-chart/candle-chart.component';
import { InrPipe } from '../../pipes/inr.pipe';
import type { Candle, NavTab, OverviewPayload, PaperPosition, ScannedStock } from '../../models/trading.models';

@Component({
  selector: 'app-overview-view',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, CandleChartComponent, InrPipe],
  templateUrl: './overview-view.component.html',
  styleUrl: './overview-view.component.css',
})
export class OverviewViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly ArrowRightIcon = ArrowRight;
  readonly PlayIcon = Play;
  readonly ShieldAlertIcon = ShieldAlert;
  readonly TrendingDownIcon = TrendingDown;
  readonly TrendingUpIcon = TrendingUp;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() navigate = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  scanner: {
    overall_regime: string;
    regime_counts: { bull: number; bear: number; choppy: number };
    stocks: ScannedStock[];
  } | null = null;
  focusSymbol = 'RELIANCE';
  focusCandles: Candle[] = [];
  loadingScan = false;
  private lastScanKey = '';

  ngOnInit(): void {
    void this.loadScan();
    void this.loadFocusCandles();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      const scanKey = `${this.overview.replay.cursor}|${this.overview.replay.scenario}|${this.overview.replay.data_source}`;
      if (scanKey !== this.lastScanKey) {
        this.lastScanKey = scanKey;
        void this.loadScan();
        void this.loadFocusCandles();
      }
    }
  }

  async loadScan(): Promise<void> {
    this.loadingScan = true;
    try {
      const res = await this.api.request<NonNullable<typeof this.scanner>>('/api/scanner');
      this.scanner = res;
      if (res.stocks.length > 0 && !res.stocks.some((s) => s.symbol === this.focusSymbol)) {
        this.focusSymbol = res.stocks[0].symbol;
        void this.loadFocusCandles();
      }
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Scan failed', isError: true });
    } finally {
      this.loadingScan = false;
    }
  }

  async loadFocusCandles(): Promise<void> {
    try {
      const res = await this.api.request<{ candles: Candle[] }>(
        `/api/candles/${encodeURIComponent(this.focusSymbol)}`
      );
      this.focusCandles = res.candles || [];
    } catch {
      // ignore transient errors
    }
  }

  selectFocusSymbol(sym: string): void {
    this.focusSymbol = sym;
    void this.loadFocusCandles();
  }

  get goalPct(): number {
    const goal = this.overview.config.daily_profit_goal;
    if (goal <= 0) return 0;
    return Math.max(0, Math.min(100, (this.overview.stats.realized_net / goal) * 100));
  }

  get focusStock(): ScannedStock | null {
    return this.scanner?.stocks.find((s) => s.symbol === this.focusSymbol) || null;
  }

  get focusPos(): PaperPosition | null {
    return this.overview.positions.find((p) => p.symbol === this.focusSymbol) || null;
  }

  posUnrealizedDiff(p: PaperPosition): number {
    return p.direction === 'BUY'
      ? (p.current_price - p.entry_price) * p.qty
      : (p.entry_price - p.current_price) * p.qty;
  }

  formatDecisionTime(t: string): string {
    return t.includes('T') ? t.split('T')[1].slice(0, 8) : t;
  }
}
