import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Bell, CandlestickChart, ListPlus, LucideAngularModule, Plus, Trash2 } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { NavTab, OverviewPayload, ScannedStock } from '../../models/trading.models';

interface WatchlistRow {
  id: number;
  name: string;
  description: string;
  symbols: string[];
  created_at: string;
  updated_at: string;
}

@Component({
  selector: 'app-watchlists-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './watchlists-view.component.html',
  styleUrl: './watchlists-view.component.css',
})
export class WatchlistsViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly BellIcon = Bell;
  readonly CandlestickChartIcon = CandlestickChart;
  readonly ListPlusIcon = ListPlus;
  readonly PlusIcon = Plus;
  readonly Trash2Icon = Trash2;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() navigate = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  watchlists: WatchlistRow[] = [];
  activeId: number | 'all' = 'all';
  scanRows: ScannedStock[] = [];
  regime = '';
  loadingScan = false;

  newName = '';
  newDesc = '';
  newSymbols: string[] = ['RELIANCE', 'HDFCBANK'];
  creating = false;
  actionFilter: 'ALL' | 'BUY' | 'SHORT' | 'WAIT' = 'ALL';
  private lastCursor = -1;

  ngOnInit(): void {
    void this.loadWatchlists();
    void this.loadScreener();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      if (this.overview.replay.cursor !== this.lastCursor) {
        this.lastCursor = this.overview.replay.cursor;
        void this.loadScreener();
      }
    }
  }

  async loadWatchlists(): Promise<void> {
    try {
      const res = await this.api.request<{ watchlists: WatchlistRow[] }>('/api/watchlists');
      this.watchlists = res.watchlists;
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async loadScreener(): Promise<void> {
    this.loadingScan = true;
    try {
      const res = await this.api.request<{ overall_regime: string; stocks: ScannedStock[] }>(
        '/api/watchlists/screener'
      );
      this.scanRows = res.stocks || [];
      this.regime = res.overall_regime || '';
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    } finally {
      this.loadingScan = false;
    }
  }

  get activeList(): WatchlistRow | null {
    return this.activeId === 'all' ? null : this.watchlists.find((w) => w.id === this.activeId) || null;
  }

  get filteredRows(): ScannedStock[] {
    let rows = this.scanRows;
    const al = this.activeList;
    if (al) {
      const set = new Set(al.symbols);
      rows = rows.filter((r) => set.has(r.symbol));
    }
    if (this.actionFilter !== 'ALL') {
      rows = rows.filter((r) => r.action === this.actionFilter);
    }
    return rows;
  }

  toggleNewSymbol(sym: string): void {
    this.newSymbols = this.newSymbols.includes(sym)
      ? this.newSymbols.filter((s) => s !== sym)
      : [...this.newSymbols, sym];
  }

  async handleCreate(): Promise<void> {
    if (!this.newName.trim() || this.newSymbols.length === 0) {
      this.toast.emit({ msg: 'Provide a watchlist name and select at least one stock.', isError: true });
      return;
    }
    try {
      const created = await this.api.request<WatchlistRow>('/api/watchlists', {
        method: 'POST',
        body: JSON.stringify({ name: this.newName, description: this.newDesc, symbols: this.newSymbols }),
      });
      this.newName = '';
      this.newDesc = '';
      this.creating = false;
      await this.loadWatchlists();
      this.activeId = created.id;
      this.toast.emit({ msg: `Saved watchlist "${created.name}".` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleDelete(id: number, name: string): Promise<void> {
    try {
      await this.api.request(`/api/watchlists/${id}`, { method: 'DELETE' });
      if (this.activeId === id) this.activeId = 'all';
      await this.loadWatchlists();
      this.toast.emit({ msg: `Deleted watchlist "${name}".` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleToggleStockInActive(sym: string): Promise<void> {
    const al = this.activeList;
    if (!al) return;
    const exists = al.symbols.includes(sym);
    const next = exists ? al.symbols.filter((s) => s !== sym) : [...al.symbols, sym];
    try {
      await this.api.request(`/api/watchlists/${al.id}`, {
        method: 'PUT',
        body: JSON.stringify({ symbols: next }),
      });
      await this.loadWatchlists();
      this.toast.emit({
        msg: exists ? `Removed ${sym} from ${al.name}.` : `Added ${sym} to ${al.name}.`,
      });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleQuickAlert(row: ScannedStock): Promise<void> {
    const threshold = Math.round(row.ltp * 1.005 * 20) / 20;
    try {
      await this.api.request('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({
          symbol: row.symbol,
          condition_type: 'PRICE_ABOVE',
          threshold,
          note: 'Quick breakout alert from screener (+0.5%)',
        }),
      });
      this.toast.emit({ msg: `Alert armed: ${row.symbol} above ₹${threshold.toFixed(2)}.` });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  vwapDiffPct(row: ScannedStock): number {
    return row.vwap > 0 ? ((row.ltp - row.vwap) / row.vwap) * 100 : 0;
  }
}
