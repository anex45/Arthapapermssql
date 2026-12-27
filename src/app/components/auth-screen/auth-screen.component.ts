import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ArrowRight,
  CandlestickChart,
  KeyRound,
  Lock,
  LucideAngularModule,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
  X,
} from 'lucide-angular';
import { AuthService } from '../../services/auth.service';
import type { AuthStatus, AuthUser } from '../../models/trading.models';
import { WorkflowGuideComponent } from '../workflow-guide/workflow-guide.component';

const STRATEGY_SPECS = [
  {
    name: 'VWAP Reclaim & Rejection',
    window: '09:30 – 14:45 IST',
    mechanism: 'Volume-weighted intraday mean reversion and institutional cross confirmation',
    exitRule: 'ATR trailing lock + 15:15 MIS square-off',
  },
  {
    name: 'Opening Range Breakout (ORB 15m)',
    window: '09:30 – 11:30 IST',
    mechanism: 'First 15-minute high/low break filtered by relative volume expansion',
    exitRule: 'Fixed R:R or breakeven shift at 0.5× target',
  },
  {
    name: 'EMA 9 / 21 Trend Continuation',
    window: '09:30 – 15:00 IST',
    mechanism: 'Short-interval momentum crossover aligned with higher-timeframe directional slope',
    exitRule: 'Dynamic stop under slow EMA or TP hit',
  },
  {
    name: 'RSI Momentum & Divergence',
    window: '09:45 – 14:45 IST',
    mechanism: '14-period Wilder RSI band shifts confirming continuation without exhaustion',
    exitRule: 'Mean-reversion exit or hard ATR stop-loss',
  },
  {
    name: 'Supertrend + Volatility Filter',
    window: '09:30 – 15:00 IST',
    mechanism: 'ATR band flip filter eliminating sideways chop during lunch consolidation',
    exitRule: 'Trailing band reversal or net goal capture',
  },
  {
    name: 'Custom Python Strategy Runner',
    window: 'User-Defined',
    mechanism: 'AST-sandboxed user Python script executed with full OHLCV history and exact NSE fee engine',
    exitRule: 'User-configured SL, TP, and leverage',
  },
];

@Component({
  selector: 'app-auth-screen',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, WorkflowGuideComponent],
  templateUrl: './auth-screen.component.html',
})
export class AuthScreenComponent implements OnChanges, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private destroyed = false;

  readonly ArrowRightIcon = ArrowRight;
  readonly CandlestickChartIcon = CandlestickChart;
  readonly KeyRoundIcon = KeyRound;
  readonly LockIcon = Lock;
  readonly MoonIcon = Moon;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly SunIcon = Sun;
  readonly UserPlusIcon = UserPlus;
  readonly XIcon = X;

  readonly strategySpecs = STRATEGY_SPECS;
  readonly heroDeskImg = '/src/assets/images/hero_quant_desk_1798273754554.jpg';
  readonly riskDetailImg = '/src/assets/images/risk_workbench_detail_1798273754706.jpg';

  @Input() authStatus: AuthStatus | null = null;
  @Input() dark = true;

  @Output() toggleTheme = new EventEmitter<void>();
  @Output() authenticated = new EventEmitter<AuthUser>();

  mode: 'login' | 'register' = 'login';
  username = '';
  displayName = '';
  email = '';
  password = '';
  confirmPassword = '';
  loading = false;
  error = '';
  authModalOpen = false;
  heroImgFailed = false;
  riskImgFailed = false;

  get firstRun(): boolean {
    return Boolean(this.authStatus && !this.authStatus.has_users && !this.authStatus.owner_env_managed);
  }

  get canRegister(): boolean {
    return true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['authStatus']) {
      this.mode = this.firstRun ? 'register' : 'login';
      if (this.mode === 'register') {
        this.resetFields();
      }
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.authModalOpen) {
      this.authModalOpen = false;
    }
  }

  openAuthModal(): void {
    this.error = '';
    if (this.mode === 'register') {
      this.resetFields();
    }
    this.authModalOpen = true;
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode = next;
    this.resetFields();
  }

  private resetFields(): void {
    this.username = '';
    this.displayName = '';
    this.email = '';
    this.password = '';
    this.confirmPassword = '';
    this.error = '';
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  async submitCredentials(): Promise<void> {
    this.error = '';
    const cleanUser = this.username.trim().toLowerCase();
    if (cleanUser.length < 3) {
      this.error = 'Username must be at least 3 characters.';
      return;
    }
    if (this.password.length < 8) {
      this.error = 'Password must be at least 8 characters.';
      return;
    }
    if (this.mode === 'register' && this.password !== this.confirmPassword) {
      this.error = 'Passwords do not match.';
      return;
    }

    this.loading = true;
    try {
      const user =
        this.mode === 'register'
          ? await this.authService.register({
              username: cleanUser,
              password: this.password,
              display_name: this.displayName.trim() || undefined,
              email: this.email.trim() || undefined,
            })
          : await this.authService.login(cleanUser, this.password);
      this.authModalOpen = false;
      this.authenticated.emit(user);
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'Authentication failed.';
    } finally {
      this.loading = false;
      if (!this.destroyed) {
        this.cdr.detectChanges();
      }
    }
  }
}

