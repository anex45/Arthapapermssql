import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { OverviewPayload } from '../../models/trading.models';

interface PortfolioPayload {
  analytics: {
    symbols: string[];
    correlation_matrix: Array<{ symbol: string; values: Record<string, number> }>;
    high_correlation_pairs: Array<{ a: string; b: string; corr: number }>;
    volatility_ranking: Array<{
      symbol: string;
      sector: string;
      session_vol_pct: number;
      bar_std_bps: number;
      sample_bars: number;
    }>;
    portfolio_var: { total_notional: number; total_margin: number; var_95_1h: number; var_99_1h: number };
  };
  sectors: Array<{
    sector: string;
    open_notional: number;
    open_margin: number;
    open_count: number;
    realized_net: number;
    trades_count: number;
  }>;
  strategy_attribution: Array<{
    strategy: string;
    trades: number;
    wins: number;
    win_rate: number;
    gross: number;
    charges: number;
    net: number;
  }>;
}

@Component({
  selector: 'app-portfolio-view',
  standalone: true,
  imports: [CommonModule, InrPipe],
  templateUrl: './portfolio-view.component.html',
  styleUrl: './portfolio-view.component.css',
})
export class PortfolioViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  data: PortfolioPayload | null = null;
  private lastSig = '';

  ngOnInit(): void {
    void this.loadPortfolio();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      const sig = `${this.overview.replay.cursor}|${this.overview.positions.length}|${this.overview.stats.closed_trades_count}`;
      if (sig !== this.lastSig) {
        this.lastSig = sig;
        void this.loadPortfolio();
      }
    }
  }

  async loadPortfolio(): Promise<void> {
    try {
      this.data = await this.api.request<PortfolioPayload>('/api/portfolio');
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  corrBg(val: number): string {
    if (val >= 0.75) return 'bg-loss/20 text-ink';
    if (val >= 0.45) return 'bg-warn/15 text-ink';
    if (val <= -0.45) return 'bg-accent/20 text-ink';
    return 'bg-subtle/40 text-muted';
  }

  maxVolPct(): number {
    const list = this.data?.analytics.volatility_ranking || [];
    if (list.length === 0) return 3;
    return Math.max(0.5, ...list.map((v) => v.session_vol_pct));
  }

  volBarWidth(val: number): number {
    return Math.max(6, Math.round((val / this.maxVolPct()) * 100));
  }
}
