import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Circle,
  Lightbulb,
  LucideAngularModule,
  ShieldCheck,
  Trophy,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { NavTab, OverviewPayload } from '../../models/trading.models';

interface CoachPayload {
  discipline_score: number;
  total_trades: number;
  rule_exits: number;
  manual_panic_exits: number;
  charge_drag_pct: number;
  runs_count: number;
  stats: OverviewPayload['stats'];
  notes: Array<{ type: 'good' | 'warn' | 'tip'; title: string; body: string }>;
  checklist: Array<{ id: string; label: string; done: boolean; detail: string }>;
  env_check: {
    upstox_access_token_set: boolean;
    telegram_bot_token_set: boolean;
    telegram_chat_id_set: boolean;
    mssql_connection_string_set: boolean;
    paper_trading_only: boolean;
  };
}

interface ArenaPayload {
  symbol: string;
  capital: number;
  leverage: number;
  winner_id: string;
  lessons: string[];
  results: Array<{
    id: string;
    name: string;
    description: string;
    charge_drag_pct: number;
    metrics: {
      total_trades: number;
      win_rate: number;
      net_pnl: number;
      gross_pnl: number;
      total_charges: number;
      profit_factor: number;
      max_drawdown: number;
    };
  }>;
}

@Component({
  selector: 'app-coach-arena-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './coach-arena-view.component.html',
  styleUrl: './coach-arena-view.component.css',
})
export class CoachArenaViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly AlertTriangleIcon = AlertTriangle;
  readonly AwardIcon = Award;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly CircleIcon = Circle;
  readonly LightbulbIcon = Lightbulb;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly TrophyIcon = Trophy;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() navigate = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  coach: CoachPayload | null = null;
  arenaSymbol = 'RELIANCE';
  arenaScenario: OverviewPayload['replay']['scenario'] = 'trending_bull';
  arenaCapital = '10000';
  arenaLoading = false;
  arena: ArenaPayload | null = null;
  private lastClosedCount = -1;

  ngOnInit(): void {
    if (this.overview) {
      this.arenaScenario = this.overview.replay.scenario;
      this.arenaCapital = String(this.overview.config.capital_per_stock || 10000);
    }
    void this.loadCoach();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      if (this.overview.stats.closed_trades_count !== this.lastClosedCount) {
        this.lastClosedCount = this.overview.stats.closed_trades_count;
        void this.loadCoach();
      }
    }
  }

  async loadCoach(): Promise<void> {
    try {
      this.coach = await this.api.request<CoachPayload>('/api/coach');
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async runArena(): Promise<void> {
    this.arenaLoading = true;
    try {
      this.arena = await this.api.request<ArenaPayload>('/api/strategy/arena', {
        method: 'POST',
        body: JSON.stringify({
          symbol: this.arenaSymbol,
          scenario: this.arenaScenario,
          capital: Number(this.arenaCapital) || 10000,
          leverage: this.overview.config.leverage,
          slippage_bps: this.overview.config.paper_slippage_bps,
        }),
      });
      this.toast.emit({ msg: `Strategy Arena finished for ${this.arenaSymbol}.` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.arenaLoading = false;
    }
  }

  get chartBars(): Array<{ id: string; label: string; netPnl: number; heightPct: number }> {
    if (!this.arena) return [];
    const maxAbs = Math.max(10, ...this.arena.results.map((r) => Math.abs(r.metrics.net_pnl)));
    return this.arena.results.map((r) => ({
      id: r.id,
      label: r.id === 'confluence_combo' ? 'Combined' : r.name.replace(' Only', ''),
      netPnl: r.metrics.net_pnl,
      heightPct: Math.max(6, Math.round((Math.abs(r.metrics.net_pnl) / maxAbs) * 100)),
    }));
  }
}
