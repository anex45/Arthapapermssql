import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Bell, LucideAngularModule, RotateCcw, Trash2 } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { OverviewPayload } from '../../models/trading.models';

interface AlertRow {
  id: number;
  symbol: string;
  condition_type: string;
  threshold: number;
  note: string;
  active: number;
  triggered: number;
  triggered_at: string;
  triggered_price: number | null;
  created_at: string;
}

const COND_LABELS: Record<string, string> = {
  PRICE_ABOVE: 'Price Crosses Above (₹)',
  PRICE_BELOW: 'Price Drops Below (₹)',
  VWAP_CROSS_UP: 'VWAP Bullish Cross',
  VWAP_CROSS_DN: 'VWAP Bearish Cross',
  DAY_CHANGE_PCT_UP: 'Intraday Gain Above (%)',
};

@Component({
  selector: 'app-alerts-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './alerts-view.component.html',
  styleUrl: './alerts-view.component.css',
})
export class AlertsViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly BellIcon = Bell;
  readonly RotateCcwIcon = RotateCcw;
  readonly Trash2Icon = Trash2;
  readonly condEntries = Object.entries(COND_LABELS);
  readonly condLabels = COND_LABELS;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() refresh = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  alerts: AlertRow[] = [];
  symbol = 'RELIANCE';
  cond = 'PRICE_ABOVE';
  threshold = '';
  note = '';
  filter: 'all' | 'armed' | 'triggered' = 'all';
  private lastCursor = -1;

  ngOnInit(): void {
    void this.loadAlerts();
    this.prefillThreshold();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      if (this.overview.replay.cursor !== this.lastCursor) {
        this.lastCursor = this.overview.replay.cursor;
        void this.loadAlerts();
      }
    }
  }

  prefillThreshold(): void {
    const match = this.overview?.universe.find((u) => u.symbol === this.symbol);
    if (match && !this.threshold && this.cond.startsWith('PRICE_')) {
      this.threshold = (match.ltp * (this.cond === 'PRICE_ABOVE' ? 1.005 : 0.995)).toFixed(2);
    }
  }

  onSymbolChange(nextSym: string): void {
    this.symbol = nextSym;
    this.threshold = '';
    this.prefillThreshold();
  }

  onCondChange(nextCond: string): void {
    this.cond = nextCond;
    this.prefillThreshold();
  }

  async loadAlerts(): Promise<void> {
    try {
      const res = await this.api.request<{ alerts: AlertRow[] }>('/api/alerts');
      this.alerts = res.alerts;
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleCreate(): Promise<void> {
    try {
      await this.api.request('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          symbol: this.symbol,
          condition_type: this.cond,
          threshold: this.cond.startsWith('VWAP_') ? 0 : Number(this.threshold) || 0,
          note: this.note,
        }),
      });
      this.note = '';
      await this.loadAlerts();
      this.refresh.emit();
      this.toast.emit({
        msg: `Created alert for ${this.symbol}. Evaluated on every replay bar and live quote sync.`,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async toggleOrReset(a: AlertRow, reset = false): Promise<void> {
    try {
      await this.api.request(`/api/alerts/${a.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: reset ? true : !a.active, reset }),
      });
      await this.loadAlerts();
      this.toast.emit({ msg: reset ? 'Alert re-armed.' : a.active ? 'Alert paused.' : 'Alert armed.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async removeAlert(id: number): Promise<void> {
    try {
      await this.api.request(`/api/alerts/${id}`, { method: 'DELETE' });
      await this.loadAlerts();
      this.toast.emit({ msg: 'Alert deleted.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  get filtered(): AlertRow[] {
    return this.alerts.filter((a) => {
      if (this.filter === 'armed') return Boolean(a.active) && !a.triggered;
      if (this.filter === 'triggered') return Boolean(a.triggered);
      return true;
    });
  }

  formatTriggerTime(raw: string): string {
    return raw.includes('T') ? raw.split('T')[1].slice(0, 8) : raw;
  }
}
