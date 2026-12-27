import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  // JWT is held strictly in JS memory (never localStorage/sessionStorage)
  private inMemoryToken = '';
  private onUnauthorized: (() => void) | null = null;

  setAuthToken(token: string): void {
    this.inMemoryToken = token.trim();
  }

  getAuthToken(): string {
    return this.inMemoryToken;
  }

  getAuthHeaders(): Record<string, string> {
    return this.inMemoryToken ? { Authorization: `Bearer ${this.inMemoryToken}` } : {};
  }

  setUnauthorizedHandler(fn: (() => void) | null): void {
    this.onUnauthorized = fn;
  }

  async request<T = Record<string, unknown>>(
    url: string,
    options?: RequestInit
  ): Promise<T> {
    const mergedHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.getAuthHeaders(),
      ...((options?.headers as Record<string, string> | undefined) || {}),
    };
    const resp = await fetch(url, {
      ...options,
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
        this.inMemoryToken &&
        !url.startsWith('/api/auth/login') &&
        !url.startsWith('/api/auth/register')
      ) {
        this.inMemoryToken = '';
        this.onUnauthorized?.();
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
      headers: this.getAuthHeaders(),
    });
    if (!resp.ok) {
      if (resp.status === 401 && this.inMemoryToken) {
        this.inMemoryToken = '';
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
