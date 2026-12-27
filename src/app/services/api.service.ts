import { Injectable } from '@angular/core';

const SESSION_TOKEN_KEY = 'arthapaper_jwt';

function readStoredToken(): string {
  try {
    return typeof sessionStorage !== 'undefined' ? (sessionStorage.getItem(SESSION_TOKEN_KEY) || '').trim() : '';
  } catch {
    return '';
  }
}

function writeStoredToken(token: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (token) sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    else sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // ignore storage restrictions
  }
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private inMemoryToken = readStoredToken();
  private cookieSessionActive = false;
  private onUnauthorized: (() => void) | null = null;

  setAuthToken(token: string): void {
    this.inMemoryToken = token.trim();
    writeStoredToken(this.inMemoryToken);
    if (!this.inMemoryToken) {
      this.cookieSessionActive = false;
    }
  }

  setCookieSession(active: boolean): void {
    this.cookieSessionActive = active;
  }

  getAuthToken(): string {
    return this.inMemoryToken;
  }

  hasSession(): boolean {
    return Boolean(this.inMemoryToken) || this.cookieSessionActive;
  }

  getAuthHeaders(): Record<string, string> {
    return this.inMemoryToken ? { Authorization: `Bearer ${this.inMemoryToken}` } : {};
  }

  setUnauthorizedHandler(fn: (() => void) | null): void {
    this.onUnauthorized = fn;
  }

  async request<T = Record<string, unknown>>(
    url: string,
    options?: RequestInit,
    silentUnauthorized = false
  ): Promise<T> {
    const mergedHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.getAuthHeaders(),
      ...((options?.headers as Record<string, string> | undefined) || {}),
    };
    const resp = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: mergedHeaders,
    });
    const text = await resp.text();
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    let data: unknown = {};
    let parsedJson = false;
    try {
      data = text ? JSON.parse(text) : {};
      parsedJson = true;
    } catch {
      data = { error: text || `HTTP ${resp.status}` };
    }
    if (!resp.ok) {
      if (
        resp.status === 401 &&
        !url.startsWith('/api/auth/login') &&
        !url.startsWith('/api/auth/register')
      ) {
        const hadSession = this.hasSession();
        this.setAuthToken('');
        if (hadSession && !silentUnauthorized) {
          this.onUnauthorized?.();
        }
      }
      const errMsg = (data as { error?: string })?.error || `Request failed (${resp.status})`;
      throw new Error(errMsg);
    }
    if (url.startsWith('/api/') && text && (!parsedJson || contentType.includes('text/html'))) {
      throw new Error('Server returned a webpage instead of an API response. Please rebuild and republish the server.');
    }
    return data as T;
  }

  async download(url: string, filename: string): Promise<void> {
    const resp = await fetch(url, {
      credentials: 'include',
      headers: this.getAuthHeaders(),
    });
    if (!resp.ok) {
      if (resp.status === 401 && this.hasSession()) {
        this.setAuthToken('');
        this.onUnauthorized?.();
      }
      const txt = await resp.text().catch(() => '');
      throw new Error(txt || `Download failed (${resp.status})`);
    }
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }
}
