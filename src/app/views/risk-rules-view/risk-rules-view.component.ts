import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, ShieldAlert, ShieldCheck } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import type { OverviewPayload } from '../../models/trading.models';

@Component({
  selector: 'app-risk-rules-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './risk-rules-view.component.html',
  styleUrl: './risk-rules-view.component.css',
})
export class RiskRulesViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly ShieldAlertIcon = ShieldAlert;
  readonly ShieldCheckIcon = ShieldCheck;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() refresh = new EventEmitter<void>();
  @Output() killSwitchTrigger = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  readonly numericFields = [
    { key: 'capital_per_stock', label: 'Capital / Stock (₹)' },
    { key: 'net_target_per_trade', label: 'Net Target / Trade (₹)' },
    { key: 'daily_profit_goal', label: 'Daily Profit Goal (₹)' },
    { key: 'daily_max_loss', label: 'Daily Max Loss (₹)' },
    { key: 'max_open_positions', label: 'Max Open Positions (1–3)' },
    { key: 'paper_slippage_bps', label: 'Paper Slippage (bps)' },
    { key: 'max_consecutive_losses', label: 'Consecutive Loss Pause' },
    { key: 'sector_cap', label: 'Max Stocks / Sector' },
    { key: 'adx_min_threshold', label: 'ADX Chop Threshold' },
  ] as const;

  readonly weightFields = [
    { key: 'vwap', label: 'VWAP Breakout' },
    { key: 'orb', label: 'ORB 15m Breakout' },
    { key: 'ema', label: 'EMA 9/21 Trend Cross' },
    { key: 'rsi', label: 'RSI Momentum Zone' },
    { key: 'rvol', label: 'Relative Volume (RVOL)' },
    { key: 'mean_reversion', label: 'Mean Reversion Filter' },
  ] as const;

  form: {
    capital_per_stock: string;
    net_target_per_trade: string;
    daily_profit_goal: string;
    daily_max_loss: string;
    max_open_positions: string;
    paper_slippage_bps: string;
    max_consecutive_losses: string;
    sector_cap: string;
    adx_min_threshold: string;
    daily_goal_lock_enabled: boolean;
    trailing_stop_enabled: boolean;
    regime_filter_enabled: boolean;
    strategy_weights: Record<string, number>;
  } = {
    capital_per_stock: '10000',
    net_target_per_trade: '100',
    daily_profit_goal: '100',
    daily_max_loss: '300',
    max_open_positions: '2',
    paper_slippage_bps: '5',
    max_consecutive_losses: '2',
    sector_cap: '1',
    adx_min_threshold: '18',
    daily_goal_lock_enabled: true,
    trailing_stop_enabled: true,
    regime_filter_enabled: true,
    strategy_weights: {},
  };

  saving = false;
  private initializedFromOverview = false;

  ngOnInit(): void {
    this.syncFromOverview();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview && !this.initializedFromOverview) {
      this.syncFromOverview();
    }
  }

  private syncFromOverview(): void {
    if (!this.overview) return;
    this.initializedFromOverview = true;
    const c = this.overview.config;
    this.form = {
      capital_per_stock: String(c.capital_per_stock),
      net_target_per_trade: String(c.net_target_per_trade),
      daily_profit_goal: String(c.daily_profit_goal),
      daily_max_loss: String(c.daily_max_loss),
      max_open_positions: String(c.max_open_positions),
      paper_slippage_bps: String(c.paper_slippage_bps),
      max_consecutive_losses: String(c.max_consecutive_losses),
      sector_cap: String(c.sector_cap),
      adx_min_threshold: String(c.adx_min_threshold),
      daily_goal_lock_enabled: c.daily_goal_lock_enabled,
      trailing_stop_enabled: c.trailing_stop_enabled,
      regime_filter_enabled: c.regime_filter_enabled,
      strategy_weights: { ...c.strategy_weights },
    };
  }

  weightVal(key: string): number {
    return Number(this.form.strategy_weights[key] ?? 1);
  }

  setWeightVal(key: string, val: number): void {
    this.form.strategy_weights = { ...this.form.strategy_weights, [key]: Number(val) };
  }

  async saveConfig(): Promise<void> {
    this.saving = true;
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({
          capital_per_stock: Number(this.form.capital_per_stock),
          net_target_per_trade: Number(this.form.net_target_per_trade),
          daily_profit_goal: Number(this.form.daily_profit_goal),
          daily_max_loss: Number(this.form.daily_max_loss),
          max_open_positions: Number(this.form.max_open_positions),
          paper_slippage_bps: Number(this.form.paper_slippage_bps),
          max_consecutive_losses: Number(this.form.max_consecutive_losses),
          sector_cap: Number(this.form.sector_cap),
          adx_min_threshold: Number(this.form.adx_min_threshold),
          daily_goal_lock_enabled: this.form.daily_goal_lock_enabled,
          trailing_stop_enabled: this.form.trailing_stop_enabled,
          regime_filter_enabled: this.form.regime_filter_enabled,
          strategy_weights: this.form.strategy_weights,
        }),
      });
      this.refresh.emit();
      this.toast.emit({ msg: 'Saved risk rules and strategy combination weights.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.saving = false;
    }
  }

  async resetLocks(): Promise<void> {
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({ kill_switch_active: false, daily_goal_locked: false }),
      });
      this.refresh.emit();
      this.toast.emit({ msg: 'Kill Switch and Daily Goal Lock cleared.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }
}
