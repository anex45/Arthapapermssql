import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Bot,
  CheckCircle2,
  Info,
  LucideAngularModule,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import { formatINR, type OverviewPayload, type TradePlan } from '../../models/trading.models';

export interface CapitalProfitRow {
  symbol: string;
  sector: string;
  direction: 'BUY' | 'SHORT';
  action: 'BUY' | 'SHORT' | 'WAIT';
  ltp: number;
  qty_for_capital: number;
  capital_used: number;
  margin_needed_for_goal: number;
  capital_1x_for_goal: number;
  qty_for_goal: number;
  fees_for_goal: number;
  conservative_net: number;
  realistic_net: number;
  aggressive_net: number;
  realistic_charges: number;
  realistic_move_pct: number;
  max_loss_sl: number;
  confidence: number;
  win_rate: number;
  atr_pct: number;
}

@Component({
  selector: 'app-goal-trader-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './goal-trader-view.component.html',
  styleUrl: './goal-trader-view.component.css',
})
export class GoalTraderViewComponent implements OnChanges {
  private readonly api = inject(ApiService);

  readonly BotIcon = Bot;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly InfoIcon = Info;
  readonly PlayIcon = Play;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly SparklesIcon = Sparkles;
  readonly TrendingDownIcon = TrendingDown;
  readonly TrendingUpIcon = TrendingUp;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  plannerMode: 'goal_to_capital' | 'capital_to_profit' = 'goal_to_capital';
  dailyGoal = '100';
  riskTier: 'conservative' | 'balanced' | 'aggressive' = 'balanced';
  leverage = 5;
  capitalLimit = '10000';
  slippageBps = '5';
  preferredSymbols: string[] = [];
  loading = false;
  activatingId: string | null = null;
  planResult: {
    overall_regime: string;
    daily_goal: number;
    preferred_symbols?: string[];
    plans: TradePlan[];
    capital_profit_matrix?: CapitalProfitRow[];
  } | null = null;

  private lastSynced = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      const cfg = this.overview.config;
      const key = `${cfg.daily_profit_goal}|${cfg.capital_per_stock}|${cfg.paper_slippage_bps}|${cfg.leverage}|${cfg.risk_tier}`;
      if (key !== this.lastSynced) {
        this.lastSynced = key;
        this.dailyGoal = String(cfg.daily_profit_goal);
        this.capitalLimit = String(cfg.capital_per_stock);
        this.slippageBps = String(cfg.paper_slippage_bps);
        this.leverage = Number(cfg.leverage || 5);
        this.riskTier = cfg.risk_tier || 'balanced';
      }
    }
  }

  togglePreferred(sym: string): void {
    this.preferredSymbols = this.preferredSymbols.includes(sym)
      ? this.preferredSymbols.filter((s) => s !== sym)
      : [...this.preferredSymbols, sym];
  }

  get dailyGoalNum(): number {
    return Number(this.dailyGoal) || this.overview.config.daily_profit_goal;
  }

  get capitalLimitNum(): number {
    return Number(this.capitalLimit) || this.overview.config.capital_per_stock;
  }

  formatTime(t: string): string {
    return t.includes('T') ? t.split('T')[1].slice(0, 8) : t;
  }

  async generatePlans(): Promise<void> {
    this.loading = true;
    try {
      const res = await this.api.request<NonNullable<typeof this.planResult>>('/api/goal-plan', {
        method: 'POST',
        body: JSON.stringify({
          planner_mode: this.plannerMode,
          daily_profit_target: Number(this.dailyGoal) || 100,
          risk_tier: this.riskTier,
          leverage: this.leverage,
          capital_limit: this.plannerMode === 'capital_to_profit' ? Number(this.capitalLimit) || 10000 : null,
          slippage_bps: Number(this.slippageBps) || 5,
          preferred_symbols: this.preferredSymbols,
        }),
      });
      this.planResult = res;
      this.refresh.emit();
      const scope = this.preferredSymbols.length ? this.preferredSymbols.join(', ') : 'auto-picked NSE leaders';
      this.toast.emit({ msg: `Generated plans & capital/profit matrix for ${scope}.` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Failed to calculate plan', isError: true });
    } finally {
      this.loading = false;
    }
  }

  async activate(plan: TradePlan, executeNow: boolean, armAuto: boolean): Promise<void> {
    this.activatingId = `${plan.id}:${executeNow ? 'exec' : 'auto'}`;
    try {
      const res = await this.api.request<{ executed: unknown[] }>('/api/goal-plan/activate', {
        method: 'POST',
        body: JSON.stringify({
          plan,
          execute_now: executeNow,
          arm_auto: armAuto,
          daily_profit_target: Number(this.dailyGoal) || plan.goal_target_net,
          risk_tier: this.riskTier,
          leverage: this.leverage,
        }),
      });
      this.refresh.emit();
      if (executeNow && armAuto) {
        this.toast.emit({ msg: `Executed ${res.executed.length} paper leg(s) and armed Autonomous Goal Trader.` });
      } else if (executeNow) {
        this.toast.emit({ msg: `Placed ${res.executed.length} simulated paper bracket order(s).` });
      } else {
        this.toast.emit({ msg: `Autonomous Goal Trader armed for ${formatINR(plan.goal_target_net, 0)} net/day.` });
      }
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Activation failed', isError: true });
    } finally {
      this.activatingId = null;
    }
  }

  async toggleAutoTrader(): Promise<void> {
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({ auto_trader_active: !this.overview.config.auto_trader_active }),
      });
      this.refresh.emit();
      this.toast.emit({
        msg: !this.overview.config.auto_trader_active
          ? 'Auto-Trader armed (PAPER_TRADING_ONLY).'
          : 'Auto-Trader paused.',
      });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Update failed', isError: true });
    }
  }

  async runDemoReplay(): Promise<void> {
    try {
      await this.api.request('/api/replay/play', { method: 'POST', body: JSON.stringify({ speed: 6 }) });
      this.refresh.emit();
      this.toast.emit({ msg: 'Replay clock started at 6x speed — watch autonomous decisions execute bar-by-bar.' });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Replay start failed', isError: true });
    }
  }
}
