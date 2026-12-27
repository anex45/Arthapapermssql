import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FlaskConical,
  LucideAngularModule,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { NavTab } from '../../models/trading.models';

interface TradeDetail {
  id: number;
  direction: string;
  mode: string;
  qty: number;
  leverage: number;
  entry_price: number;
  exit_price: number;
  stop_loss: number;
  target_price: number;
  gross_pnl: number;
  total_charges: number;
  net_pnl: number;
  exit_reason: string;
  rationale: string;
  opened_at: string;
  closed_at: string;
}

interface BacktestRunRow {
  id: number;
  run_type: string;
  symbol: string;
  params: Record<string, unknown>;
  summary: Record<string, unknown>;
  created_at: string;
}

interface StrategyStockGroup {
  key: string;
  strategy_tag: string;
  symbol: string;
  sector: string;
  trades_count: number;
  wins: number;
  losses: number;
  win_rate: number;
  gross_pnl: number;
  total_charges: number;
  net_pnl: number;
  avg_net: number;
  best_trade: number;
  worst_trade: number;
  avg_qty: number;
  avg_leverage: number;
  modes: string[];
  directions: string[];
  last_traded_at: string;
  trades: TradeDetail[];
  matching_runs: BacktestRunRow[];
}

interface StrategyPerfPayload {
  groups: StrategyStockGroup[];
  backtest_runs: BacktestRunRow[];
  totals: {
    combos: number;
    profitable_combos: number;
    losing_combos: number;
    total_trades: number;
    total_net_pnl: number;
    total_charges: number;
    best_combo: { strategy_tag: string; symbol: string; net_pnl: number } | null;
    worst_combo: { strategy_tag: string; symbol: string; net_pnl: number } | null;
  };
}

type SortKey = 'net_pnl' | 'win_rate' | 'trades_count' | 'total_charges' | 'avg_net';

@Component({
  selector: 'app-strategy-performance-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './strategy-performance-view.component.html',
  styleUrl: './strategy-performance-view.component.css',
})
export class StrategyPerformanceViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly ArrowDownIcon = ArrowDown;
  readonly ArrowUpIcon = ArrowUp;
  readonly ChevronDownIcon = ChevronDown;
  readonly ChevronRightIcon = ChevronRight;
  readonly FlaskConicalIcon = FlaskConical;
  readonly RefreshCwIcon = RefreshCw;
  readonly SearchIcon = Search;
  readonly TrendingDownIcon = TrendingDown;
  readonly TrendingUpIcon = TrendingUp;

  @Input() refreshToken = 0;
  @Output() navigate = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  data: StrategyPerfPayload | null = null;
  loading = true;
  query = '';
  modeFilter: 'all' | 'replay' | 'live' = 'all';
  dirFilter: 'all' | 'BUY' | 'SHORT' = 'all';
  outcomeFilter: 'all' | 'profit' | 'loss' = 'all';
  sortKey: SortKey = 'net_pnl';
  sortDir: 'desc' | 'asc' = 'desc';
  expandedKey: string | null = null;

  ngOnInit(): void {
    void this.loadData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshToken'] && !changes['refreshToken'].firstChange) {
      void this.loadData();
    }
  }

  async loadData(): Promise<void> {
    this.loading = true;
    try {
      this.data = await this.api.request<StrategyPerfPayload>('/api/analytics/strategy-stock');
    } catch (err) {
      this.toast.emit({
        msg: err instanceof Error ? err.message : 'Failed to load strategy performance.',
        isError: true,
      });
    } finally {
      this.loading = false;
    }
  }

  toggleSort(nextKey: SortKey): void {
    if (this.sortKey === nextKey) {
      this.sortDir = this.sortDir === 'desc' ? 'asc' : 'desc';
    } else {
      this.sortKey = nextKey;
      this.sortDir = 'desc';
    }
  }

  applyPresetSort(key: SortKey, dir: 'desc' | 'asc'): void {
    this.sortKey = key;
    this.sortDir = dir;
  }

  toggleExpanded(key: string): void {
    this.expandedKey = this.expandedKey === key ? null : key;
  }

  get filtered(): StrategyStockGroup[] {
    if (!this.data) return [];
    const q = this.query.trim().toLowerCase();
    return this.data.groups
      .filter((g) => {
        if (q && !g.symbol.toLowerCase().includes(q) && !g.strategy_tag.toLowerCase().includes(q)) return false;
        if (this.modeFilter !== 'all' && !g.modes.includes(this.modeFilter)) return false;
        if (this.dirFilter !== 'all' && !g.directions.includes(this.dirFilter)) return false;
        if (this.outcomeFilter === 'profit' && g.net_pnl <= 0) return false;
        if (this.outcomeFilter === 'loss' && g.net_pnl >= 0) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = Number(a[this.sortKey]) - Number(b[this.sortKey]);
        return this.sortDir === 'desc' ? -diff : diff;
      });
  }

  formatModes(modes: string[]): string {
    return modes.map((m) => (m === 'live' ? 'Live' : 'Replay')).join('/');
  }

  formatParamsInline(obj: Record<string, unknown>): string {
    const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (entries.length === 0) return 'Default parameters';
    return entries
      .slice(0, 6)
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
      .join(' · ');
  }

  formatRunDate(raw: string): string {
    return raw.slice(0, 16).replace('T', ' ');
  }
}
