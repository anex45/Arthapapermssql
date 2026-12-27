import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { MarketWindowMetaDto, OverviewPayload } from '../../models/trading.models';

interface BacktestResult {
  symbol: string;
  market_window?: MarketWindowMetaDto;
  trades: Array<Record<string, unknown>>;
  equity_curve: Array<{ index: number; time: string; equity: number }>;
  heatmap: Array<{ bucket: string; trades: number; win_rate: number; net_pnl: number }>;
  metrics: {
    total_trades: number;
    wins: number;
    losses: number;
    win_rate: number;
    net_pnl: number;
    gross_pnl: number;
    total_charges: number;
    profit_factor: number;
    expectancy: number;
    sharpe: number;
    max_drawdown: number;
    return_pct: number;
  };
}

interface OptimizeResult {
  symbol: string;
  market_window?: MarketWindowMetaDto;
  tested_combinations: number;
  leaderboard: Array<{
    params: { ema_fast: number; ema_slow: number; sl_atr_mult: number; tp_atr_mult: number; min_agree: number };
    metrics: BacktestResult['metrics'];
    score: number;
  }>;
  monte_carlo: {
    iterations: number;
    paths: Array<{ trade: number; p5: number; p25: number; p50: number; p75: number; p95: number }>;
    summary: {
      p5_final: number;
      p50_final: number;
      p95_final: number;
      median_max_dd: number;
      worst_max_dd: number;
      prob_profit: number;
      prob_hit_goal: number;
      prob_ruin: number;
    };
  };
}

@Component({
  selector: 'app-strategy-lab-view',
  standalone: true,
  imports: [CommonModule, FormsModule, InrPipe],
  templateUrl: './strategy-lab-view.component.html',
})
export class StrategyLabViewComponent implements OnInit {
  private readonly api = inject(ApiService);

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  readonly marketDayPresets = [1, 3, 5, 10, 20];
  symbol = 'RELIANCE';
  scenario: OverviewPayload['replay']['scenario'] = 'trending_bull';
  marketDays = 5;
  startDate = '';
  endDate = '';
  capital = '10000';
  leverage = 5;
  emaFast = '9';
  emaSlow = '21';
  slMult = '1.2';
  tpMult = '1.9';
  minAgree = '2';
  useVwap = true;
  useOrb = true;
  useEma = true;
  useRsi = true;
  trailing = true;
  iterations = '600';

  btLoading = false;
  optLoading = false;
  btResult: BacktestResult | null = null;
  optResult: OptimizeResult | null = null;

  ngOnInit(): void {
    if (this.overview?.config) {
      this.capital = String(this.overview.config.capital_per_stock || 10000);
      this.leverage = Number(this.overview.config.leverage || 5);
    }
    if (this.overview?.replay) {
      this.scenario = this.overview.replay.scenario || 'trending_bull';
      this.endDate = this.overview.replay.end_date || '';
    }
  }

  selectMarketDays(days: number): void {
    this.marketDays = days;
    this.startDate = '';
  }

  async runBacktest(): Promise<void> {
    this.btLoading = true;
    try {
      const res = await this.api.request<BacktestResult>('/api/strategy/backtest', {
        method: 'POST',
        body: JSON.stringify({
          symbol: this.symbol,
          scenario: this.scenario,
          market_days: this.startDate && this.endDate ? undefined : this.marketDays,
          start_date: this.startDate || undefined,
          end_date: this.endDate || undefined,
          params: {
            capital: Number(this.capital) || 10000,
            leverage: this.leverage,
            slippage_bps: this.overview.config.paper_slippage_bps,
            ema_fast: Number(this.emaFast),
            ema_slow: Number(this.emaSlow),
            sl_atr_mult: Number(this.slMult),
            tp_atr_mult: Number(this.tpMult),
            min_agree: Number(this.minAgree),
            use_vwap: this.useVwap,
            use_orb: this.useOrb,
            use_ema: this.useEma,
            use_rsi: this.useRsi,
            trailing_enabled: this.trailing,
          },
        }),
      });
      this.btResult = res;
      this.toast.emit({
        msg: `Backtest completed on ${this.symbol} (${res.market_window?.label || `${this.marketDays}d`}): ${res.metrics.total_trades} trades, net ₹${res.metrics.net_pnl.toFixed(2)}.`,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.btLoading = false;
    }
  }

  async runOptimizer(): Promise<void> {
    this.optLoading = true;
    try {
      const res = await this.api.request<OptimizeResult>('/api/strategy/optimize', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'optimize',
          symbol: this.symbol,
          scenario: this.scenario,
          market_days: this.startDate && this.endDate ? undefined : this.marketDays,
          start_date: this.startDate || undefined,
          end_date: this.endDate || undefined,
          capital: Number(this.capital) || 10000,
          leverage: this.leverage,
          slippage_bps: this.overview.config.paper_slippage_bps,
          daily_goal: this.overview.config.daily_profit_goal,
          iterations: Number(this.iterations) || 600,
        }),
      });
      this.optResult = res;
      this.toast.emit({
        msg: `Tested ${res.tested_combinations} strategy sets on ${res.market_window?.label || `${this.marketDays}d`} + ${res.monte_carlo.iterations} Monte Carlo runs.`,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.optLoading = false;
    }
  }

  applyOptimizerRow(row: OptimizeResult['leaderboard'][number]): void {
    this.emaFast = String(row.params.ema_fast);
    this.emaSlow = String(row.params.ema_slow);
    this.slMult = String(row.params.sl_atr_mult);
    this.tpMult = String(row.params.tp_atr_mult);
    this.minAgree = String(row.params.min_agree);
    this.toast.emit({ msg: 'Applied top optimizer parameters to Strategy Lab.' });
  }

  get btCurveSvg(): { line: string; area: string; zeroY: number; minVal: number; maxVal: number } {
    const pts = this.btResult?.equity_curve || [];
    const w = 640;
    const h = 190;
    const padX = 14;
    const padY = 16;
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

  get mcSvg(): { p95: string; p50: string; p5: string; minVal: number; maxVal: number } {
    const paths = this.optResult?.monte_carlo.paths || [];
    const w = 520;
    const h = 190;
    const padX = 14;
    const padY = 16;
    if (paths.length === 0) return { p95: '', p50: '', p5: '', minVal: 0, maxVal: 0 };
    const allVals = paths.flatMap((p) => [p.p5, p.p50, p.p95]);
    const minVal = Math.min(...allVals);
    const maxVal = Math.max(...allVals, minVal + 10);
    const range = maxVal - minVal || 1;
    const build = (sel: (p: OptimizeResult['monte_carlo']['paths'][number]) => number) =>
      paths
        .map((p, idx) => {
          const x = paths.length === 1 ? w / 2 : padX + (idx / (paths.length - 1)) * (w - padX * 2);
          const y = h - padY - ((sel(p) - minVal) / range) * (h - padY * 2);
          return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
    return {
      p95: build((p) => p.p95),
      p50: build((p) => p.p50),
      p5: build((p) => p.p5),
      minVal,
      maxVal,
    };
  }
}
