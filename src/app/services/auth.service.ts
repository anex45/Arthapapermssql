import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { logOutFirebase, signInWithGoogle } from '../../lib/firebase';
import type { AuthStatus, AuthUser, UserIntegrationsMasked } from '../models/trading.models';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);

  readonly authStatus = signal<AuthStatus | null>(null);
  readonly authChecked = signal<boolean>(false);
  readonly authUser = signal<AuthUser | null>(null);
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
    if (!this.api.getAuthToken()) return;
    try {
      const me = await this.api.request<{ user: AuthUser; integrations: UserIntegrationsMasked }>('/api/auth/me');
      this.authUser.set(me.user);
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
    this.api.setAuthToken(res.token);
    this.authUser.set(res.user);
    await this.refreshAuthStatus();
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
    this.api.setAuthToken(res.token);
    this.authUser.set(res.user);
    await this.refreshAuthStatus();
    return res.user;
  }

  async loginWithGoogle(): Promise<AuthUser> {
    const cred = await signInWithGoogle();
    const idToken = await cred.user.getIdToken();
    const res = await this.api.request<{ token: string; user: AuthUser; integrations: UserIntegrationsMasked }>(
      '/api/auth/firebase',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }
    );
    this.api.setAuthToken(res.token);
    this.authUser.set(res.user);
    await this.refreshAuthStatus();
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
    try {
      await logOutFirebase();
    } catch {
      // ignore if signed in via password
    }
    this.api.setAuthToken('');
    this.authUser.set(null);
    await this.refreshAuthStatus();
  }
}
