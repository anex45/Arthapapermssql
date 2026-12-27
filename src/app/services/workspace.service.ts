import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import type { NavTab, OverviewPayload } from '../models/trading.models';

const SESSION_TAB_KEY = 'arthapaper_tab';

function readStoredTab(): NavTab | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const val = (sessionStorage.getItem(SESSION_TAB_KEY) || '').trim();
    return val ? (val as NavTab) : null;
  } catch {
    return null;
  }
}

function writeStoredTab(tab: NavTab | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (tab) sessionStorage.setItem(SESSION_TAB_KEY, tab);
    else sessionStorage.removeItem(SESSION_TAB_KEY);
  } catch {
    // ignore storage errors
  }
}

@Injectable({
  providedIn: 'root',
})
export class WorkspaceService {
  private readonly api = inject(ApiService);

  readonly activeTab = signal<NavTab>(readStoredTab() || 'overview');
  readonly selectedSymbol = signal<string>('RELIANCE');
  readonly overview = signal<OverviewPayload | null>(null);
  readonly error = signal<string | null>(null);
  readonly refreshToken = signal<number>(0);
  readonly toast = signal<{ msg: string; isError: boolean } | null>(null);

  private streamCtrl: AbortController | null = null;
  private lastLiveRefreshAt = 0;

  showToast(msg: string, isError = false): void {
    this.toast.set({ msg, isError });
    window.setTimeout(() => {
      const cur = this.toast();
      if (cur?.msg === msg) {
        this.toast.set(null);
      }
    }, 4200);
  }

  navigate(next: NavTab, symbol?: string): void {
    if (symbol) {
      this.selectedSymbol.set(symbol);
    }
    this.activeTab.set(next);
    writeStoredTab(next);
  }

  async fetchOverview(): Promise<void> {
    if (!this.api.hasSession()) return;
    try {
      const data = await this.api.request<OverviewPayload>('/api/overview');
      this.overview.set(data);
      this.error.set(null);
      this.refreshToken.update((n) => n + 1);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to reach server');
    }
  }

  connectStream(): void {
    this.disconnectStream();
    if (!this.api.hasSession()) return;
    const ctrl = new AbortController();
    this.streamCtrl = ctrl;
    let closed = false;

    const triggerRefresh = () => {
      void this.fetchOverview();
    };
    const triggerLiveRefresh = () => {
      const now = Date.now();
      if (now - this.lastLiveRefreshAt >= 300) {
        this.lastLiveRefreshAt = now;
        void this.fetchOverview();
      }
    };

    const run = async () => {
      try {
        const resp = await fetch('/api/stream', {
          credentials: 'include',
          headers: this.api.getAuthHeaders(),
          signal: ctrl.signal,
        });
        if (!resp.ok || !resp.body) return;
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!closed && !ctrl.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const eventLine = frame.split('\n').find((l) => l.startsWith('event:'));
            const eventName = eventLine ? eventLine.slice(6).trim() : '';
            if (eventName === 'live_tick') {
              triggerLiveRefresh();
            } else if (
              eventName === 'replay_tick' ||
              eventName === 'positions_updated' ||
              eventName === 'config_updated' ||
              eventName === 'market_sync' ||
              eventName === 'upstox_updated' ||
              eventName === 'alerts_updated'
            ) {
              triggerRefresh();
            }
          }
        }
      } catch {
        // aborted on disconnect
      } finally {
        closed = true;
      }
    };

    void run();
  }

  disconnectStream(): void {
    if (this.streamCtrl) {
      this.streamCtrl.abort();
      this.streamCtrl = null;
    }
  }

  clearWorkspace(): void {
    this.disconnectStream();
    this.overview.set(null);
    this.error.set(null);
    this.activeTab.set('overview');
    writeStoredTab(null);
  }
}
