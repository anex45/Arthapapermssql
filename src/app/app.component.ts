import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import {
  Activity,
  Bot,
  CandlestickChart,
  FlaskConical,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  type LucideIconData,
  Menu,
  Moon,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Sun,
  Webhook,
  X,
} from 'lucide-angular';
import { ApiService } from './services/api.service';
import { AuthService } from './services/auth.service';
import { WorkspaceService } from './services/workspace.service';
import { AuthScreenComponent } from './components/auth-screen/auth-screen.component';
import { CommandPaletteComponent, type PaletteNavItem } from './components/command-palette/command-palette.component';
import { ConfirmDrawerComponent } from './components/confirm-drawer/confirm-drawer.component';
import { IntegrationGateBannerComponent } from './components/integration-gate-banner/integration-gate-banner.component';
import { SubTabBarComponent, type SubTabOption } from './components/sub-tab-bar/sub-tab-bar.component';
import { WorkflowGuideComponent } from './components/workflow-guide/workflow-guide.component';
import { OverviewViewComponent } from './views/overview-view/overview-view.component';
import { AutoTraderHubViewComponent } from './views/auto-trader-hub-view/auto-trader-hub-view.component';
import { TerminalViewComponent } from './views/terminal-view/terminal-view.component';
import { JournalViewComponent } from './views/journal-view/journal-view.component';
import { StrategyPerformanceViewComponent } from './views/strategy-performance-view/strategy-performance-view.component';
import { AlertsViewComponent } from './views/alerts-view/alerts-view.component';
import { WatchlistsViewComponent } from './views/watchlists-view/watchlists-view.component';
import { StrategyLabViewComponent } from './views/strategy-lab-view/strategy-lab-view.component';
import { CustomStrategiesViewComponent } from './views/custom-strategies-view/custom-strategies-view.component';
import { PortfolioViewComponent } from './views/portfolio-view/portfolio-view.component';
import { FeeCalculatorViewComponent } from './views/fee-calculator-view/fee-calculator-view.component';
import { CoachArenaViewComponent } from './views/coach-arena-view/coach-arena-view.component';
import { PlaybookViewComponent } from './views/playbook-view/playbook-view.component';
import { ChallengesViewComponent } from './views/challenges-view/challenges-view.component';
import { RiskRulesViewComponent } from './views/risk-rules-view/risk-rules-view.component';
import { ReportsViewComponent } from './views/reports-view/reports-view.component';
import { IntegrationsViewComponent } from './views/integrations-view/integrations-view.component';
import type { AuthUser, NavTab, UniverseStock } from './models/trading.models';

interface NavGroup {
  label: string;
  items: Array<{ id: NavTab; label: string; icon: LucideIconData; matches: NavTab[] }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Desk',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, matches: ['overview'] },
      { id: 'goal_trader', label: 'Auto Trader', icon: Bot, matches: ['goal_trader'] },
      { id: 'terminal', label: 'Live & Replay', icon: CandlestickChart, matches: ['terminal'] },
      {
        id: 'journal',
        label: 'Positions & Alerts',
        icon: ScrollText,
        matches: ['journal', 'strategy_pnl', 'alerts', 'watchlists'],
      },
    ],
  },
  {
    label: 'Lab & Learning',
    items: [
      {
        id: 'strategy_lab',
        label: 'Strategy Lab',
        icon: FlaskConical,
        matches: ['strategy_lab', 'custom_scripts', 'portfolio', 'fees'],
      },
      {
        id: 'coach',
        label: 'Learn & Playbook',
        icon: GraduationCap,
        matches: ['coach', 'playbook', 'challenges', 'workflow'],
      },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'risk', label: 'Risk & Reports', icon: ShieldCheck, matches: ['risk', 'reports'] },
      { id: 'integrations', label: 'Integrations', icon: Webhook, matches: ['integrations'] },
    ],
  },
];

const PALETTE_ITEMS: PaletteNavItem[] = [
  { id: 'overview', label: 'Overview', group: 'Desk', icon: LayoutDashboard },
  { id: 'goal_trader', label: 'Auto Trader & Top Picks', group: 'Desk', icon: Bot },
  { id: 'terminal', label: 'Live & Replay Terminal', group: 'Desk', icon: CandlestickChart },
  { id: 'journal', label: 'Positions & Trade Journal', group: 'Positions & Alerts', icon: ScrollText },
  { id: 'strategy_pnl', label: 'Strategy × Stock P&L', group: 'Positions & Alerts', icon: ScrollText },
  { id: 'alerts', label: 'Price & VWAP Alerts', group: 'Positions & Alerts', icon: ScrollText },
  { id: 'watchlists', label: 'Custom Watchlists & Screener', group: 'Positions & Alerts', icon: ScrollText },
  { id: 'strategy_lab', label: 'Backtest & Monte Carlo Lab', group: 'Strategy Lab', icon: FlaskConical },
  { id: 'custom_scripts', label: 'Custom Python & Scripts', group: 'Strategy Lab', icon: FlaskConical },
  { id: 'portfolio', label: 'Portfolio Correlation & VaR', group: 'Strategy Lab', icon: FlaskConical },
  { id: 'fees', label: 'NSE Fee Calculator', group: 'Strategy Lab', icon: FlaskConical },
  { id: 'coach', label: 'Learn & Strategy Arena', group: 'Learn & Playbook', icon: GraduationCap },
  { id: 'playbook', label: 'Playbook & Daily Routine', group: 'Learn & Playbook', icon: GraduationCap },
  { id: 'challenges', label: 'Mastery Challenges', group: 'Learn & Playbook', icon: GraduationCap },
  { id: 'workflow', label: 'End-to-End User Guide', group: 'Learn & Playbook', icon: GraduationCap },
  { id: 'risk', label: 'Risk Rules & Kill Switch', group: 'Risk & Reports', icon: ShieldCheck },
  { id: 'reports', label: 'Reports & CSV Exports', group: 'Risk & Reports', icon: ShieldCheck },
  { id: 'integrations', label: 'Upstox, Telegram & MSSQL', group: 'System', icon: Webhook },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    LucideAngularModule,
    AuthScreenComponent,
    CommandPaletteComponent,
    ConfirmDrawerComponent,
    IntegrationGateBannerComponent,
    SubTabBarComponent,
    WorkflowGuideComponent,
    OverviewViewComponent,
    AutoTraderHubViewComponent,
    TerminalViewComponent,
    JournalViewComponent,
    StrategyPerformanceViewComponent,
    AlertsViewComponent,
    WatchlistsViewComponent,
    StrategyLabViewComponent,
    CustomStrategiesViewComponent,
    PortfolioViewComponent,
    FeeCalculatorViewComponent,
    CoachArenaViewComponent,
    PlaybookViewComponent,
    ChallengesViewComponent,
    RiskRulesViewComponent,
    ReportsViewComponent,
    IntegrationsViewComponent,
  ],
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit, OnDestroy {
  readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  readonly workspace = inject(WorkspaceService);

  readonly ActivityIcon = Activity;
  readonly KeyRoundIcon = KeyRound;
  readonly LogOutIcon = LogOut;
  readonly MenuIcon = Menu;
  readonly MoonIcon = Moon;
  readonly RefreshCwIcon = RefreshCw;
  readonly SearchIcon = Search;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly SunIcon = Sun;
  readonly XIcon = X;

  readonly navGroups = NAV_GROUPS;
  readonly paletteItems = PALETTE_ITEMS;

  mobileMenuOpen = false;
  unlockingReplay = false;
  paletteOpen = false;
  confirmState: 'none' | 'squareoff' | 'killswitch' = 'none';

  readonly labSubTabs: Array<SubTabOption<NavTab>> = [
    { id: 'strategy_lab', label: 'Backtest & Monte Carlo' },
    { id: 'custom_scripts', label: 'Python Strategies & Scripts' },
    { id: 'portfolio', label: 'Portfolio & VaR' },
    { id: 'fees', label: 'Fee Calculator' },
  ];

  readonly learnSubTabs: Array<SubTabOption<NavTab>> = [
    { id: 'coach', label: 'Arena & Coach' },
    { id: 'playbook', label: 'Playbook & Routine' },
    { id: 'challenges', label: 'Challenges' },
    { id: 'workflow', label: 'End-to-End Guide' },
  ];

  readonly riskSubTabs: Array<SubTabOption<NavTab>> = [
    { id: 'risk', label: 'Risk & Regime Rules' },
    { id: 'reports', label: 'Reports & CSV' },
  ];

  ngOnInit(): void {
    this.api.setUnauthorizedHandler(() => {
      this.auth.authUser.set(null);
      this.auth.integrations.set(null);
      this.workspace.clearWorkspace();
      void this.auth.refreshAuthStatus();
      this.workspace.showToast('Session expired. Please sign in again.', true);
    });
    void this.bootstrapSession();
  }

  private async bootstrapSession(): Promise<void> {
    const user = await this.auth.bootstrapAuth();
    if (user) {
      this.handleAuthenticated(user, true);
    }
  }

  ngOnDestroy(): void {
    this.api.setUnauthorizedHandler(null);
    this.workspace.disconnectStream();
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeyDown(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.paletteOpen = !this.paletteOpen;
    }
  }

  handleAuthenticated(user: AuthUser, preserveTab = false): void {
    this.auth.authUser.set(user);
    if (!preserveTab || !PALETTE_ITEMS.some((p) => p.id === this.workspace.activeTab())) {
      this.workspace.navigate(user.integration_ready ? 'overview' : 'integrations');
    }
    void this.auth.refreshAuthStatus();
    this.workspace.connectStream();
    void this.workspace.fetchOverview();
  }

  async handleSignOut(): Promise<void> {
    await this.auth.signOut();
    this.workspace.clearWorkspace();
    this.workspace.showToast('Signed out cleanly. Session token revoked.');
  }

  async handleUnlockReplay(): Promise<void> {
    this.unlockingReplay = true;
    try {
      await this.auth.unlockReplay();
      this.workspace.showToast(
        'Replay Practice Mode unlocked. You can add live credentials anytime in Integrations.'
      );
      this.workspace.connectStream();
      void this.workspace.fetchOverview();
    } catch (err) {
      this.workspace.showToast((err as Error).message, true);
    } finally {
      this.unlockingReplay = false;
    }
  }

  handleNavigate(next: NavTab, symbol?: string): void {
    this.workspace.navigate(next, symbol);
    this.mobileMenuOpen = false;
  }

  onNavEvent(ev: { tab: NavTab; symbol?: string }): void {
    this.handleNavigate(ev.tab, ev.symbol);
  }

  onToastEvent(ev: { msg: string; isError?: boolean }): void {
    this.workspace.showToast(ev.msg, Boolean(ev.isError));
  }

  async handleStepReplay(): Promise<void> {
    try {
      const res = await this.api.request<{ current_time: string; cursor: number; total_bars: number }>(
        '/api/replay/step',
        {
          method: 'POST',
          body: JSON.stringify({ bars: 1 }),
        }
      );
      this.workspace.showToast(`Stepped replay to ${res.current_time} (${res.cursor}/${res.total_bars}).`);
      void this.workspace.fetchOverview();
    } catch (err) {
      this.workspace.showToast((err as Error).message, true);
    }
  }

  async handleSquareOffAll(): Promise<void> {
    this.confirmState = 'none';
    try {
      const res = await this.api.request<{ closed: unknown[] }>('/api/paper/squareoff-all', {
        method: 'POST',
      });
      this.workspace.showToast(`Squared off ${res.closed.length} paper position(s).`);
      void this.workspace.fetchOverview();
    } catch (err) {
      this.workspace.showToast((err as Error).message, true);
    }
  }

  async handleKillSwitch(): Promise<void> {
    this.confirmState = 'none';
    try {
      await this.api.request('/api/risk', {
        method: 'PUT',
        body: JSON.stringify({ kill_switch_active: true, kill_switch_reason: 'Manual emergency trigger' }),
      });
      this.workspace.showToast('Emergency Kill Switch engaged. All open paper positions squared off.');
      void this.workspace.fetchOverview();
    } catch (err) {
      this.workspace.showToast((err as Error).message, true);
    }
  }

  get positionsSubTabs(): Array<SubTabOption<NavTab>> {
    const count = this.workspace.overview()?.stats.open_positions_count ?? 0;
    return [
      { id: 'journal', label: 'Positions & Journal', count },
      { id: 'strategy_pnl', label: 'Strategy × Stock P&L' },
      { id: 'alerts', label: 'Price Alerts' },
      { id: 'watchlists', label: 'Watchlists & Screener' },
    ];
  }

  get activePaletteItem(): PaletteNavItem {
    const tab = this.workspace.activeTab();
    return PALETTE_ITEMS.find((n) => n.id === tab) || PALETTE_ITEMS[0];
  }

  get tickerUniverse(): UniverseStock[] {
    const ov = this.workspace.overview();
    if (!ov) return [];
    const tracked = ov.config.tracked_symbols || [];
    if (tracked.length) {
      const trackedRows = ov.universe.filter((u) => tracked.includes(u.symbol));
      if (trackedRows.length) return trackedRows;
    }
    return ov.universe.slice(0, 8);
  }

  get inPositionsHub(): boolean {
    const t = this.workspace.activeTab();
    return t === 'journal' || t === 'strategy_pnl' || t === 'alerts' || t === 'watchlists';
  }

  get inLabHub(): boolean {
    const t = this.workspace.activeTab();
    return t === 'strategy_lab' || t === 'custom_scripts' || t === 'portfolio' || t === 'fees';
  }

  get inLearnHub(): boolean {
    const t = this.workspace.activeTab();
    return t === 'coach' || t === 'playbook' || t === 'challenges' || t === 'workflow';
  }

  get inRiskHub(): boolean {
    const t = this.workspace.activeTab();
    return t === 'risk' || t === 'reports';
  }
}
