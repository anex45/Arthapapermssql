import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  Lock,
  LucideAngularModule,
  Send,
  Trash2,
  Users,
} from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import type { AuthUser, UpstoxStatus, UserIntegrationsMasked } from '../../models/trading.models';

interface TelegramStatus {
  configured: boolean;
  has_bot_token: boolean;
  bot_token_masked: string;
  chat_id_masked: string;
  polling_active: boolean;
  logs: Array<{
    id: number;
    direction: string;
    command_or_type: string;
    message: string;
    status: string;
    created_at: string;
  }>;
}

@Component({
  selector: 'app-integrations-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './integrations-view.component.html',
})
export class IntegrationsViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private loadSeq = 0;

  readonly CheckCircle2Icon = CheckCircle2;
  readonly DatabaseIcon = Database;
  readonly DownloadIcon = Download;
  readonly KeyRoundIcon = KeyRound;
  readonly LockIcon = Lock;
  readonly SendIcon = Send;
  readonly Trash2Icon = Trash2;
  readonly UsersIcon = Users;

  @Input({ required: true }) dbPath!: string;
  @Input({ required: true }) authUser!: AuthUser;
  @Output() userRefresh = new EventEmitter<void>();
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  myInteg: UserIntegrationsMasked | null = null;
  upstox: UpstoxStatus | null = null;
  telegram: TelegramStatus | null = null;
  usersList: AuthUser[] = [];

  myUpstoxToken = '';
  myUpstoxKey = '';
  myUpstoxSecret = '';
  myUpstoxRedirect = '';
  myTgBot = '';
  myTgChat = '';
  myMssql = '';
  savingVault = false;
  deletingAll = false;
  confirmingClearAll = false;

  authCode = '';
  oauthUrl = '';
  simCmd = '/status';
  simReply = '';

  get isOwner(): boolean {
    return this.authUser?.role === 'owner';
  }

  get hasUpstoxSavedInDb(): boolean {
    const mi = this.myInteg;
    if (!mi) return Boolean(this.authUser?.has_upstox);
    return Boolean(
      mi.upstox_source === 'db' ||
        mi.has_upstox ||
        mi.has_upstox_token ||
        mi.has_upstox_api_key ||
        mi.has_upstox_api_secret ||
        Boolean(mi.upstox_redirect_uri) ||
        Boolean(mi.upstox_token_masked) ||
        Boolean(mi.upstox_user_id)
    );
  }

  get hasTelegramSavedInDb(): boolean {
    const mi = this.myInteg;
    if (!mi) return Boolean(this.authUser?.has_telegram);
    return Boolean(
      mi.telegram_source === 'db' ||
        mi.has_telegram ||
        Boolean(mi.telegram_bot_token_masked) ||
        Boolean(mi.telegram_chat_id_masked)
    );
  }

  get hasMssqlSavedInDb(): boolean {
    const mi = this.myInteg;
    if (!mi) return Boolean(this.authUser?.has_mssql);
    return Boolean(mi.mssql_source === 'db' || mi.has_mssql);
  }

  get hasAnySavedIntegration(): boolean {
    return this.hasUpstoxSavedInDb || this.hasTelegramSavedInDb || this.hasMssqlSavedInDb;
  }

  ngOnInit(): void {
    const cached = this.authService.integrations();
    if (cached && !this.myInteg) {
      this.myInteg = cached;
    }
    void this.loadStatuses();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['authUser'] && !changes['authUser'].firstChange) {
      const prev = changes['authUser'].previousValue as AuthUser | undefined;
      const curr = changes['authUser'].currentValue as AuthUser | undefined;
      if (prev?.id !== curr?.id) {
        this.myInteg = this.authService.integrations();
        void this.loadStatuses();
      }
    }
  }

  async loadStatuses(): Promise<void> {
    const seq = ++this.loadSeq;
    try {
      const [mineRes, upstoxRes, tgRes] = await Promise.allSettled([
        this.api.request<UserIntegrationsMasked>('/api/user/integrations'),
        this.api.request<UpstoxStatus>('/api/upstox/status'),
        this.api.request<TelegramStatus>('/api/telegram/status'),
      ]);
      if (seq !== this.loadSeq) return;

      if (mineRes.status === 'fulfilled') {
        this.myInteg = mineRes.value;
        this.authService.integrations.set(mineRes.value);
      } else {
        this.toast.emit({ msg: (mineRes.reason as Error)?.message || 'Failed to load saved credentials.', isError: true });
      }
      if (upstoxRes.status === 'fulfilled') {
        this.upstox = upstoxRes.value;
      }
      if (tgRes.status === 'fulfilled') {
        this.telegram = tgRes.value;
      }

      const redirect = this.myInteg?.upstox_redirect_uri || this.upstox?.redirect_uri || '';
      if (!this.myUpstoxRedirect && redirect) {
        this.myUpstoxRedirect = redirect;
      }
      if (this.isOwner) {
        const usersRes = await this.api
          .request<{ users: AuthUser[] }>('/api/auth/users')
          .catch(() => ({ users: [] }));
        if (seq === this.loadSeq) {
          this.usersList = usersRes.users;
        }
      }
      this.cdr.markForCheck();
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async saveMyVault(): Promise<void> {
    const hasInput = Boolean(
      this.myUpstoxToken.trim() ||
        this.myUpstoxKey.trim() ||
        this.myUpstoxSecret.trim() ||
        this.myUpstoxRedirect.trim() ||
        this.myTgBot.trim() ||
        this.myTgChat.trim() ||
        this.myMssql.trim()
    );
    if (!hasInput && !this.hasAnySavedIntegration) {
      this.toast.emit({ msg: 'Enter at least one integration credential to save.', isError: true });
      return;
    }
    this.savingVault = true;
    this.confirmingClearAll = false;
    try {
      const updated = await this.api.request<UserIntegrationsMasked>('/api/user/integrations', {
        method: 'PUT',
        body: JSON.stringify({
          upstox_access_token: this.myUpstoxToken || undefined,
          upstox_api_key: this.myUpstoxKey || undefined,
          upstox_api_secret: this.myUpstoxSecret || undefined,
          upstox_redirect_uri: this.myUpstoxRedirect || undefined,
          telegram_bot_token: this.myTgBot || undefined,
          telegram_chat_id: this.myTgChat || undefined,
          mssql_connection_string: this.myMssql || undefined,
        }),
      });
      this.loadSeq++;
      this.myInteg = updated;
      this.authService.integrations.set(updated);
      this.myUpstoxToken = '';
      this.myUpstoxKey = '';
      this.myUpstoxSecret = '';
      this.myTgBot = '';
      this.myTgChat = '';
      this.myMssql = '';
      this.cdr.markForCheck();
      await this.loadStatuses();
      this.userRefresh.emit();
      this.refresh.emit();
      this.toast.emit({ msg: 'Credentials encrypted (AES-256-GCM) and saved to your account.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.savingVault = false;
      this.cdr.markForCheck();
    }
  }

  async clearMyVault(kind: 'upstox' | 'telegram' | 'mssql'): Promise<void> {
    try {
      const updated = await this.api.request<UserIntegrationsMasked>(`/api/user/integrations/${kind}`, {
        method: 'DELETE',
      });
      this.loadSeq++;
      this.myInteg = updated;
      this.authService.integrations.set(updated);
      if (kind === 'upstox') {
        this.myUpstoxToken = '';
        this.myUpstoxKey = '';
        this.myUpstoxSecret = '';
        this.myUpstoxRedirect = '';
        this.oauthUrl = '';
        this.authCode = '';
      } else if (kind === 'telegram') {
        this.myTgBot = '';
        this.myTgChat = '';
      } else if (kind === 'mssql') {
        this.myMssql = '';
      }
      this.confirmingClearAll = false;
      this.cdr.markForCheck();
      await this.loadStatuses();
      this.userRefresh.emit();
      this.refresh.emit();
      this.toast.emit({ msg: `Deleted saved ${kind.toUpperCase()} credentials from your account.` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async clearAllVault(): Promise<void> {
    this.deletingAll = true;
    try {
      const updated = await this.api.request<UserIntegrationsMasked>('/api/user/integrations', {
        method: 'DELETE',
      });
      this.loadSeq++;
      this.myInteg = updated;
      this.authService.integrations.set(updated);
      this.myUpstoxToken = '';
      this.myUpstoxKey = '';
      this.myUpstoxSecret = '';
      this.myUpstoxRedirect = '';
      this.myTgBot = '';
      this.myTgChat = '';
      this.myMssql = '';
      this.oauthUrl = '';
      this.authCode = '';
      this.confirmingClearAll = false;
      this.cdr.markForCheck();
      await this.loadStatuses();
      this.userRefresh.emit();
      this.refresh.emit();
      this.toast.emit({ msg: 'Deleted all saved integrations from your account.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.deletingAll = false;
      this.cdr.markForCheck();
    }
  }

  async verifyToken(): Promise<void> {
    try {
      const res = await this.api.request<{
        ok: boolean;
        reason?: string;
        profile?: { user_name?: string };
        status: UpstoxStatus;
      }>('/api/upstox/verify', { method: 'POST' });
      this.upstox = res.status;
      this.refresh.emit();
      this.cdr.markForCheck();
      this.toast.emit({
        msg: res.ok
          ? `Upstox token valid (${res.profile?.user_name || res.status.user_id}).`
          : res.reason || 'Token invalid',
        isError: !res.ok,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async requestV3AutoToken(): Promise<void> {
    try {
      const res = await this.api.request<{ message: string }>('/api/upstox/request-token-v3', {
        method: 'POST',
      });
      await this.loadStatuses();
      this.toast.emit({ msg: res.message });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async buildOAuthUrl(): Promise<void> {
    try {
      const res = await this.api.request<{ loginUrl: string }>('/api/upstox/oauth-url', {
        method: 'POST',
        body: JSON.stringify({ redirect_uri: this.myUpstoxRedirect }),
      });
      this.oauthUrl = res.loginUrl;
      this.cdr.markForCheck();
      this.toast.emit({ msg: 'Generated Upstox v2 OAuth login URL.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async exchangeCode(): Promise<void> {
    try {
      const u = await this.api.request<UpstoxStatus>('/api/upstox/exchange-code', {
        method: 'POST',
        body: JSON.stringify({ code: this.authCode, redirect_uri: this.myUpstoxRedirect }),
      });
      this.upstox = u;
      this.authCode = '';
      await this.loadStatuses();
      this.userRefresh.emit();
      this.refresh.emit();
      this.cdr.markForCheck();
      this.toast.emit({ msg: 'Exchanged auth code for fresh Upstox access token.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async syncMarketData(): Promise<void> {
    try {
      const res = await this.api.request<{ usedLive: boolean; message: string }>('/api/upstox/sync-market', {
        method: 'POST',
      });
      this.refresh.emit();
      this.toast.emit({ msg: res.message, isError: !res.usedLive });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async testTelegram(): Promise<void> {
    try {
      const res = await this.api.request<{ ok: boolean; error?: string }>('/api/telegram/test', {
        method: 'POST',
      });
      await this.loadStatuses();
      this.toast.emit({
        msg: res.ok ? 'Test alert sent to Telegram.' : res.error || 'Telegram send failed.',
        isError: !res.ok,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async togglePolling(): Promise<void> {
    try {
      const t = await this.api.request<TelegramStatus>('/api/telegram/polling', {
        method: 'POST',
        body: JSON.stringify({ enable: !this.telegram?.polling_active }),
      });
      this.telegram = t;
      this.refresh.emit();
      this.toast.emit({
        msg: t.polling_active ? 'Two-way Telegram bot polling started.' : 'Telegram polling stopped.',
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async runSimulatedCmd(): Promise<void> {
    try {
      const res = await this.api.request<{ reply: string }>('/api/telegram/simulate-cmd', {
        method: 'POST',
        body: JSON.stringify({ command: this.simCmd }),
      });
      this.simReply = res.reply;
      await this.loadStatuses();
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async downloadFile(url: string, filename: string): Promise<void> {
    try {
      await this.api.download(url, filename);
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  sourceLabel(src?: 'db' | 'owner_env' | 'none'): string {
    if (src === 'db') return 'Encrypted DB';
    return 'Not Set';
  }

  formatExpiry(exp?: string): string {
    if (!exp) return '—';
    return `${exp.slice(0, 16).replace('T', ' ')} UTC`;
  }
}
