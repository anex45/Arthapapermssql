import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { DecisionLogItem, PaperPosition, PaperTrade, TodayStats } from '../../models/trading.models';

interface EquityPoint {
  trade: number;
  label: string;
  equity: number;
}

interface HeatmapRow {
  bucket: string;
  trades: number;
  wins: number;
  win_rate: number;
  net_pnl: number;
}

interface JournalPayload {
  trades: PaperTrade[];
  positions: PaperPosition[];
  decisions: DecisionLogItem[];
  stats: TodayStats;
  equity_curve: EquityPoint[];
  heatmap: HeatmapRow[];
}

@Component({
  selector: 'app-journal-view',
  standalone: true,
  imports: [CommonModule, InrPipe],
  templateUrl: './journal-view.component.html',
  styleUrl: './journal-view.component.css',
})
export class JournalViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  @Input() refreshToken = 0;
  @Output() refreshGlobal = new EventEmitter<void>();
  @Output() squareOffAllRequest = new EventEmitter<void>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  data: JournalPayload | null = null;
  expandedTradeId: number | null = null;

  ngOnInit(): void {
    void this.loadJournal();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['refreshToken'] && !changes['refreshToken'].firstChange) {
      void this.loadJournal();
    }
  }

  async loadJournal(): Promise<void> {
    try {
      this.data = await this.api.request<JournalPayload>('/api/journal');
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleClosePosition(id: number, symbol: string): Promise<void> {
    try {
      await this.api.request(`/api/paper/positions/${id}/close`, { method: 'POST' });
      this.toast.emit({ msg: `Squared off paper position in ${symbol}.` });
      await this.loadJournal();
      this.refreshGlobal.emit();
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  toggleTrade(id: number): void {
    this.expandedTradeId = this.expandedTradeId === id ? null : id;
  }

  get equitySvg(): {
    linePath: string;
    areaPath: string;
    zeroY: number;
    minVal: number;
    maxVal: number;
    points: Array<{ x: number; y: number; label: string; equity: number }>;
  } {
    const curve = this.data?.equity_curve || [];
    const w = 520;
    const h = 190;
    const padX = 16;
    const padY = 18;
    if (curve.length === 0) {
      return { linePath: '', areaPath: '', zeroY: h - padY, minVal: 0, maxVal: 0, points: [] };
    }
    const vals = curve.map((p) => p.equity);
    const minVal = Math.min(0, ...vals);
    const maxVal = Math.max(0, ...vals, minVal + 10);
    const range = maxVal - minVal || 1;
    const pts = curve.map((p, idx) => {
      const x =
        curve.length === 1
          ? w / 2
          : padX + (idx / (curve.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.equity - minVal) / range) * (h - padY * 2);
      return { x, y, label: p.label, equity: p.equity };
    });
    const zeroY = h - padY - ((0 - minVal) / range) * (h - padY * 2);
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      pts.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`
        : '';
    return { linePath, areaPath, zeroY, minVal, maxVal, points: pts };
  }

  heatmapMaxAbs(): number {
    const rows = this.data?.heatmap || [];
    if (rows.length === 0) return 100;
    return Math.max(10, ...rows.map((r) => Math.abs(r.net_pnl)));
  }

  heatmapHeightPct(pnl: number): number {
    return Math.max(6, Math.round((Math.abs(pnl) / this.heatmapMaxAbs()) * 100));
  }
}
