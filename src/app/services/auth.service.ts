import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import type { AuthStatus, AuthUser, UserIntegrationsMasked } from '../models/trading.models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);

  readonly authStatus = signal<AuthStatus | null>(null);
  readonly authChecked = signal<boolean>(false);
  readonly authUser = signal<AuthUser | null>(null);
  readonly integrations = signal<UserIntegrationsMasked | null>(null);
  readonly darkMode = signal<boolean>(this.readInitialTheme());

  constructor() {
    this.applyThemeClass(this.darkMode());
  }

  private readInitialTheme(): boolean {
    try {
      const saved = localStorage.getItem('arthapaper-theme');
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  }

  private applyThemeClass(dark: boolean): void {
    const root = document.documentElement;
    if (dark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('arthapaper-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }

  toggleTheme(): void {
    const next = !this.darkMode();
    this.darkMode.set(next);
    this.applyThemeClass(next);
  }

  async bootstrapAuth(): Promise<AuthUser | null> {
    try {
      const [statusRes, meRes] = await Promise.allSettled([
        this.api.request<AuthStatus>('/api/auth/status'),
        this.api.request<{ user: AuthUser; integrations: UserIntegrationsMasked }>('/api/auth/me', undefined, true),
      ]);
      if (statusRes.status === 'fulfilled') {
        this.authStatus.set(statusRes.value);
      } else {
        this.authStatus.set(null);
      }
      if (meRes.status === 'fulfilled' && meRes.value?.user) {
        this.api.setCookieSession(true);
        this.authUser.set(meRes.value.user);
        this.integrations.set(meRes.value.integrations || null);
        return meRes.value.user;
      }
      this.api.setAuthToken('');
      this.authUser.set(null);
      this.integrations.set(null);
      return null;
    } finally {
      this.authChecked.set(true);
    }
  }

  async refreshAuthStatus(): Promise<void> {
    try {
      const st = await this.api.request<AuthStatus>('/api/auth/status');
      this.authStatus.set(st);
    } catch {
      this.authStatus.set(null);
    } finally {
      this.authChecked.set(true);
    }
  }

  async refreshAuthMe(): Promise<void> {
    if (!this.api.hasSession()) return;
    try {
      const me = await this.api.request<{ user: AuthUser; integrations: UserIntegrationsMasked }>('/api/auth/me');
      this.authUser.set(me.user);
      this.integrations.set(me.integrations || null);
    } catch {
      // handled by unauthorized handler
    }
  }

  async login(username: string, password: string): Promise<AuthUser> {
    const res = await this.api.request<{ token: string; user: AuthUser; integrations: UserIntegrationsMasked }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }
    );
    if (!res?.token || !res?.user) {
      throw new Error('Invalid sign-in response from server.');
    }
    this.api.setAuthToken(res.token);
    this.api.setCookieSession(true);
    this.integrations.set(res.integrations || null);
    return res.user;
  }

  async register(input: {
    username: string;
    password: string;
    display_name?: string;
    email?: string;
  }): Promise<AuthUser> {
    const res = await this.api.request<{ token: string; user: AuthUser; integrations: UserIntegrationsMasked }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    if (!res?.token || !res?.user) {
      throw new Error('Invalid registration response from server.');
    }
    this.api.setAuthToken(res.token);
    this.api.setCookieSession(true);
    this.integrations.set(res.integrations || null);
    return res.user;
  }

  async unlockReplay(): Promise<AuthUser> {
    const res = await this.api.request<{ user: AuthUser }>('/api/auth/unlock-replay', { method: 'POST' });
    this.authUser.set(res.user);
    return res.user;
  }

  async signOut(): Promise<void> {
    try {
      await this.api.request('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local token even if already expired
    }
    this.api.setAuthToken('');
    this.authUser.set(null);
    this.integrations.set(null);
    await this.refreshAuthStatus();
  }
}
