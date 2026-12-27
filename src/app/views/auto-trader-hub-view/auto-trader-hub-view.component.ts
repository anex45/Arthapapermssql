import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Activity,
  Award,
  Bot,
  CandlestickChart,
  Lock,
  LucideAngularModule,
  Play,
  Radio,
  ShieldAlert,
  Square,
  TrendingDown,
  TrendingUp,
  Wifi,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { ConfirmDrawerComponent } from '../../components/confirm-drawer/confirm-drawer.component';
import { SubTabBarComponent, type SubTabOption } from '../../components/sub-tab-bar/sub-tab-bar.component';
import { InrPipe } from '../../pipes/inr.pipe';
import { GoalTraderViewComponent } from '../goal-trader-view/goal-trader-view.component';
import type { NavTab, OverviewPayload, UniverseStock } from '../../models/trading.models';

interface TopPickRow {
  symbol: string;
  name: string;
  sector: string;
  ltp: number;
  day_change_pct: number;
  action: 'BUY' | 'SHORT' | 'WAIT';
  direction: 'BUY' | 'SHORT';
  qty: number;
  margin_used: number;
  target_price: number;
  stop_loss: number;
  move_pct: number;
  expected_gross: number;
  expected_charges: number;
  expected_net_profit: number;
  max_loss_net: number;
  estimated_win_rate: number;
  confidence: number;
  agreeing_strategies: number;
  total_strategies: number;
  winning_strategies: Array<{ label: string; note: string }>;
  regime: string;
  adx: number;
  rsi: number;
  rvol: number;
  vwap: number;
  rank_score: number;
  is_tracked: boolean;
}

const INTERVAL_OPTIONS = [
  { value: 100, label: '100 ms (fast gap)' },
  { value: 250, label: '250 ms' },
  { value: 500, label: '500 ms' },
  { value: 1000, label: '1 s (recommended)' },
  { value: 2000, label: '2 s' },
];

const PREDEFINED_STRATEGIES = [
  { id: 'vwap', label: 'VWAP Position', note: 'Intraday fair-value cross & reclaim' },
  { id: 'orb', label: 'ORB 15m Breakout', note: 'Opening 15-minute range expansion' },
  { id: 'ema', label: 'EMA 9/21 Trend', note: 'Fast/slow directional trend crossover' },
  { id: 'rsi', label: 'RSI Momentum', note: '14-period Wilder momentum zone' },
  { id: 'rvol', label: 'RVOL Surge', note: 'Relative institutional volume confirmation' },
  { id: 'mean_reversion', label: 'Mean Reversion', note: 'Stretched VWAP/RSI pullback setup' },
];

@Component({
  selector: 'app-auto-trader-hub-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideAngularModule,
    SubTabBarComponent,
    ConfirmDrawerComponent,
    GoalTraderViewComponent,
    InrPipe,
  ],
  templateUrl: './auto-trader-hub-view.component.html',
  styleUrl: './auto-trader-hub-view.component.css',
})
export class AutoTraderHubViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly ActivityIcon = Activity;
  readonly AwardIcon = Award;
  readonly BotIcon = Bot;
  readonly CandlestickChartIcon = CandlestickChart;
  readonly LockIcon = Lock;
  readonly PlayIcon = Play;
  readonly RadioIcon = Radio;
  readonly ShieldAlertIcon = ShieldAlert;
  readonly SquareIcon = Square;
  readonly TrendingDownIcon = TrendingDown;
  readonly TrendingUpIcon = TrendingUp;
  readonly WifiIcon = Wifi;

  readonly intervalOptions = INTERVAL_OPTIONS;
  readonly predefinedStrategies = PREDEFINED_STRATEGIES;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() navigate = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  subTab: 'auto' | 'top_picks' | 'planner' = 'auto';
  stockCount = 3;
  selectedSlots: string[] = ['RELIANCE', 'HDFCBANK', 'ICICIBANK'];

  capital = '10000';
  dailyGoal = '100';
  leverage = 5;
  riskTier: 'conservative' | 'balanced' | 'aggressive' = 'balanced';
  autoDataMode: 'replay_paper' | 'live_upstox_paper' = 'replay_paper';
  onlySellOnProfit = false;
  enforceMisCutoff = true;
  intervalMs = 1000;
  strategySource: 'builtin_confluence' | 'predefined_selected' | 'custom_script' = 'builtin_confluence';
  selectedBuiltins: string[] = ['vwap', 'orb', 'ema', 'rsi', 'rvol', 'mean_reversion'];
  customStrategyId: number | null = null;
  busy = false;
  pendingMode: 'replay_paper' | 'live_upstox_paper' | null = null;
  wsCheckMsg: string | null = null;
  picksScope: 'all' | 'tracked' = 'all';
  topPicks: TopPickRow[] = [];
  picksRegime = '';
  loadingPicks = false;

  private lastSyncKey = '';
  private lastPicksCursor = -1;

  ngOnInit(): void {
    if (this.overview) {
      const cfg = this.overview.config;
      this.stockCount = Math.max(1, Math.min(10, cfg.tracked_symbols.length || 3));
      this.selectedSlots = cfg.tracked_symbols.length
        ? [...cfg.tracked_symbols].slice(0, 10)
        : ['RELIANCE', 'HDFCBANK', 'ICICIBANK'];
      this.syncFromConfig();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      this.syncFromConfig();
      if (this.subTab === 'top_picks' && this.overview.replay.cursor !== this.lastPicksCursor) {
        this.lastPicksCursor = this.overview.replay.cursor;
        void this.loadTopPicks();
      }
    }
  }

  private syncFromConfig(): void {
    const cfg = this.overview.config;
    const customList = this.overview.custom_strategies || [];
    const key = `${cfg.capital_per_stock}|${cfg.daily_profit_goal}|${cfg.leverage}|${cfg.risk_tier}|${cfg.auto_data_mode}|${cfg.only_sell_on_profit}|${cfg.enforce_mis_cutoff}|${cfg.live_feed_interval_ms}|${cfg.auto_strategy_source}|${(cfg.auto_builtin_strategies || []).join(',')}|${cfg.auto_custom_strategy_id}|${customList.length}`;
    if (key === this.lastSyncKey) return;
    this.lastSyncKey = key;

    this.capital = String(cfg.capital_per_stock);
    this.dailyGoal = String(cfg.daily_profit_goal);
    this.leverage = Number(cfg.leverage || 5);
    this.riskTier = cfg.risk_tier || 'balanced';
    this.autoDataMode = cfg.auto_data_mode || 'replay_paper';
    this.onlySellOnProfit = Boolean(cfg.only_sell_on_profit);
    this.enforceMisCutoff = cfg.enforce_mis_cutoff !== false;
    this.intervalMs = Number(cfg.live_feed_interval_ms || 1000);
    this.strategySource = cfg.auto_strategy_source || 'builtin_confluence';
    if (cfg.auto_builtin_strategies?.length) {
      this.selectedBuiltins = [...cfg.auto_builtin_strategies];
    }
    this.customStrategyId = cfg.auto_custom_strategy_id ?? customList[0]?.id ?? null;
  }

  get subTabOptions(): SubTabOption<'auto' | 'top_picks' | 'planner'>[] {
    return [
      { id: 'auto', label: 'Auto-Trader & Intraday P&L', count: this.overview.stats.open_positions_count },
      { id: 'top_picks', label: 'Top Picks by Strategy', count: this.overview.universe.length },
      { id: 'planner', label: 'Goal & Capital Planner' },
    ];
  }

  get customStrategies() {
    return this.overview.custom_strategies || [];
  }

  get activeStrategyBadge(): string {
    const cfg = this.overview.config;
    if (cfg.auto_strategy_source === 'custom_script') {
      const name = this.customStrategies.find((c) => c.id === cfg.auto_custom_strategy_id)?.name || 'Python Script';
      return `Custom: ${name}`;
    }
    if (cfg.auto_strategy_source === 'predefined_selected') {
      return `Predefined (${(cfg.auto_builtin_strategies || []).length})`;
    }
    return 'All 6 Confluence';
  }

  get goalNum(): number {
    return Math.max(1, Number(this.dailyGoal) || this.overview.config.daily_profit_goal || 100);
  }

  get goalPct(): number {
    return Math.max(0, Math.min(100, Math.round((this.overview.stats.total_mtm / this.goalNum) * 100)));
  }

  get capitalNum(): number {
    return Math.max(500, Number(this.capital) || this.overview.config.capital_per_stock || 10000);
  }

  get normalizedSlots(): string[] {
    const out: string[] = [];
    const pool = this.overview.universe.map((u) => u.symbol);
    for (let i = 0; i < this.stockCount; i++) {
      const candidate = this.selectedSlots[i];
      if (candidate && pool.includes(candidate) && !out.includes(candidate)) {
        out.push(candidate);
      } else {
        const fallback = pool.find((sym) => !out.includes(sym)) || pool[0] || 'RELIANCE';
        out.push(fallback);
      }
    }
    return out;
  }

  slotMeta(sym: string): UniverseStock | undefined {
    return this.overview.universe.find((u) => u.symbol === sym);
  }

  isSymbolUsedElsewhere(sym: string, index: number): boolean {
    return this.normalizedSlots.some((s, i) => i !== index && s === sym);
  }

  onStockCountChange(val: number): void {
    this.stockCount = Math.max(1, Math.min(10, Number(val) || 1));
  }

  onSlotChange(index: number, nextSym: string): void {
    const copy = [...this.normalizedSlots];
    copy[index] = nextSym;
    this.selectedSlots = copy;
  }

  applyPreset(symbols: string[]): void {
    const valid = symbols.filter((s) => this.overview.universe.some((u) => u.symbol === s));
    this.stockCount = Math.max(1, valid.length);
    this.selectedSlots = valid;
  }

  toggleBuiltin(id: string): void {
    if (this.selectedBuiltins.includes(id)) {
      if (this.selectedBuiltins.length > 1) {
        this.selectedBuiltins = this.selectedBuiltins.filter((x) => x !== id);
      }
    } else {
      this.selectedBuiltins = [...this.selectedBuiltins, id];
    }
  }

  customPerfNote(cs: NonNullable<OverviewPayload['custom_strategies']>[number]): string {
    const metrics = (cs.last_result as { metrics?: { net_pnl?: number; win_rate?: number } } | null)?.metrics;
    if (metrics && typeof metrics.net_pnl === 'number') {
      return ` — Last Backtest: ₹${metrics.net_pnl.toFixed(2)} (${metrics.win_rate ?? 0}% win)`;
    }
    return ' — Not backtested yet';
  }

  joinStrategyLabels(list: Array<{ label: string; note: string }>): string {
    return list.length ? list.map((w) => w.label).join(' · ') : 'Waiting for clear alignment';
  }

  onSubTabChange(next: 'auto' | 'top_picks' | 'planner'): void {
    this.subTab = next;
    if (next === 'top_picks') {
      void this.loadTopPicks();
    }
  }

  setPicksScopeAndLoad(scope: 'all' | 'tracked'): void {
    this.picksScope = scope;
    void this.loadTopPicks();
  }

  async confirmModeSwitch(): Promise<void> {
    if (!this.pendingMode) return;
    const next = this.pendingMode;
    this.pendingMode = null;
    this.autoDataMode = next;
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({ auto_data_mode: next }),
      });
      this.refresh.emit();
      this.toast.emit({
        msg:
          next === 'live_upstox_paper'
            ? 'Switched to Live Upstox Quotes (Paper P&L Only — zero real orders).'
            : 'Switched to Replay Test (Paper P&L Only).',
      });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Mode switch failed', isError: true });
    }
  }

  async saveTracked(): Promise<void> {
    const slots = this.normalizedSlots;
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({
          tracked_symbols: slots,
          max_open_positions: slots.length,
        }),
      });
      this.refresh.emit();
      this.toast.emit({ msg: `Saved ${slots.length} tracked stock(s): ${slots.join(', ')}.` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Save failed', isError: true });
    }
  }

  async startAuto(): Promise<void> {
    if (this.strategySource === 'custom_script' && !this.customStrategyId) {
      this.toast.emit({ msg: 'Create or select a Custom Python Strategy before starting Auto-Trading.', isError: true });
      return;
    }
    this.busy = true;
    const slots = this.normalizedSlots;
    try {
      await this.api.request('/api/auto-trader/start', {
        method: 'POST',
        body: JSON.stringify({
          tracked_symbols: slots,
          capital_per_stock: Math.max(500, Number(this.capital) || this.overview.config.capital_per_stock),
          daily_profit_goal: Math.max(1, Number(this.dailyGoal) || this.overview.config.daily_profit_goal),
          max_open_positions: slots.length,
          leverage: this.leverage,
          risk_tier: this.riskTier,
          only_sell_on_profit: this.onlySellOnProfit,
          enforce_mis_cutoff: this.enforceMisCutoff,
          auto_data_mode: this.autoDataMode,
          live_feed_interval_ms: this.intervalMs,
          auto_strategy_source: this.strategySource,
          auto_builtin_strategies: this.selectedBuiltins,
          auto_custom_strategy_id: this.customStrategyId,
          execute_now: true,
          start_replay: this.autoDataMode === 'replay_paper',
        }),
      });
      this.refresh.emit();
      this.toast.emit({
        msg:
          this.autoDataMode === 'live_upstox_paper'
            ? `Started Auto-Trader (Live Upstox Quotes → Paper Record) at ${this.intervalMs}ms gap.`
            : 'Started Auto-Trader (Replay Test → Paper Record).',
      });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Start failed', isError: true });
    } finally {
      this.busy = false;
    }
  }

  async stopAuto(): Promise<void> {
    this.busy = true;
    try {
      await this.api.request('/api/auto-trader/stop', { method: 'POST' });
      this.refresh.emit();
      this.toast.emit({ msg: 'Auto-Trader stopped. Open paper positions remain safely tracked.' });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Stop failed', isError: true });
    } finally {
      this.busy = false;
    }
  }

  async toggleLiveFeed(): Promise<void> {
    try {
      if (this.overview.live_feed?.active) {
        await this.api.request('/api/live-feed/stop', { method: 'POST' });
        this.toast.emit({ msg: 'Live quote polling paused.' });
      } else {
        await this.api.request('/api/live-feed/start', {
          method: 'POST',
          body: JSON.stringify({ interval_ms: this.intervalMs }),
        });
        this.toast.emit({ msg: `Live quote polling started (${this.intervalMs}ms gap).` });
      }
      this.refresh.emit();
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Feed toggle failed', isError: true });
    }
  }

  async checkWsAuth(): Promise<void> {
    this.wsCheckMsg = 'Checking Upstox v3 WebSocket feed authorization…';
    try {
      const res = await this.api.request<{ ok: boolean; authorized_redirect_uri?: string; reason?: string }>('/api/upstox/ws-authorize');
      if (res.ok) {
        this.wsCheckMsg = 'Upstox V3 WebSocket feed authorized and ready.';
      } else {
        this.wsCheckMsg = `WS unavailable: ${res.reason || 'Token required in Integrations.'}`;
      }
    } catch (err) {
      this.wsCheckMsg = `WS check failed: ${err instanceof Error ? err.message : 'Error'}`;
    }
  }

  async loadTopPicks(): Promise<void> {
    this.loadingPicks = true;
    try {
      const cap = this.capitalNum;
      const res = await this.api.request<{ overall_regime: string; picks: TopPickRow[] }>(
        `/api/top-picks?scope=${this.picksScope}&capital=${cap}&leverage=${this.leverage}`
      );
      this.topPicks = res.picks || [];
      this.picksRegime = res.overall_regime || '';
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Failed to load picks', isError: true });
    } finally {
      this.loadingPicks = false;
    }
  }

  async quickPaperTrade(pick: TopPickRow): Promise<void> {
    try {
      const reasons = pick.winning_strategies.map((w) => w.label).join(' + ');
      await this.api.request('/api/paper/order', {
        method: 'POST',
        body: JSON.stringify({
          symbol: pick.symbol,
          direction: pick.direction,
          qty: pick.qty,
          leverage: this.leverage,
          stop_loss: pick.stop_loss,
          target_price: pick.target_price,
          strategy_tag: `Top Pick (${pick.agreeing_strategies}/${pick.total_strategies})`,
          rationale: `Aligned: ${reasons || 'Confluence setup'}.`,
        }),
      });
      this.refresh.emit();
      this.toast.emit({ msg: `Opened paper ${pick.direction} ${pick.symbol} x${pick.qty}.` });
    } catch (err) {
      this.toast.emit({ msg: err instanceof Error ? err.message : 'Order failed', isError: true });
    }
  }
}
