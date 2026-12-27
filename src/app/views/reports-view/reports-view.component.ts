import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Download, FileSpreadsheet, LucideAngularModule } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';

interface ReportsPayload {
  counts: { trades: number; strategy_runs: number; decisions: number; alerts: number };
  totals: {
    gross: number;
    brokerage: number;
    stt: number;
    exchange_txn: number;
    sebi: number;
    stamp_duty: number;
    gst: number;
    slippage: number;
    total_charges: number;
    net: number;
  };
  runs: Array<{
    id: number;
    run_type: string;
    symbol: string;
    params_json: string;
    summary_json: string;
    created_at: string;
  }>;
}

@Component({
  selector: 'app-reports-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, InrPipe],
  templateUrl: './reports-view.component.html',
  styleUrl: './reports-view.component.css',
})
export class ReportsViewComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly DownloadIcon = Download;
  readonly FileSpreadsheetIcon = FileSpreadsheet;

  data: ReportsPayload | null = null;
  dailyGoal = 100;
  winDaysPct = 65;
  tradingDays = 20;
  startCap = 10000;

  ngOnInit(): void {
    void this.api
      .request<ReportsPayload>('/api/reports/summary')
      .then((res) => {
        this.data = res;
      })
      .catch(() => null);
  }

  onDaysChange(val: number): void {
    this.tradingDays = Math.max(5, Math.min(25, Number(val) || 20));
  }

  downloadCsv(kind: string): void {
    void this.api.download(`/api/reports/csv/${kind}`, `arthapaper_${kind}.csv`);
  }

  get exportCards(): Array<{ kind: string; title: string; meta: string }> {
    return [
      {
        kind: 'trades',
        title: 'Closed Trades Ledger',
        meta: `${this.data?.counts.trades ?? 0} rows · itemized fees`,
      },
      {
        kind: 'tax_summary',
        title: 'FY Tax & Charge Summary',
        meta: `Total charges ₹${(this.data?.totals.total_charges ?? 0).toFixed(2)}`,
      },
      {
        kind: 'decisions',
        title: 'Autonomous Decision Log',
        meta: `${this.data?.counts.decisions ?? 0} audit events`,
      },
      {
        kind: 'strategy_runs',
        title: 'Backtest & Optimizer Archive',
        meta: `${this.data?.counts.strategy_runs ?? 0} Python runs`,
      },
    ];
  }

  get projection(): {
    series: Array<{ day: number; label: string; balance: number }>;
    expectedMonthly: number;
    finalBal: number;
  } {
    const out = [{ day: 0, label: 'Start', balance: this.startCap }];
    let bal = this.startCap;
    const avgLossFactor = 0.85;
    const winRate = this.winDaysPct / 100;
    const evPerDay = winRate * this.dailyGoal - (1 - winRate) * this.dailyGoal * avgLossFactor;
    for (let d = 1; d <= this.tradingDays; d++) {
      bal += evPerDay;
      out.push({ day: d, label: `D${d}`, balance: Math.round(bal) });
    }
    return {
      series: out,
      expectedMonthly: Math.round(evPerDay * this.tradingDays),
      finalBal: Math.round(bal),
    };
  }

  get projectionSvg(): { line: string; area: string; minVal: number; maxVal: number; baseY: number } {
    const series = this.projection.series;
    const w = 640;
    const h = 175;
    const padX = 14;
    const padY = 14;
    if (series.length === 0) return { line: '', area: '', minVal: 0, maxVal: 0, baseY: h - padY };
    const vals = series.map((p) => p.balance);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals, minVal + 10);
    const range = maxVal - minVal || 1;
    const pts = series.map((p, idx) => ({
      x: series.length === 1 ? w / 2 : padX + (idx / (series.length - 1)) * (w - padX * 2),
      y: h - padY - ((p.balance - minVal) / range) * (h - padY * 2),
    }));
    const baseY = h - padY;
    const line = pts.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const area =
      pts.length > 1
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';
    return { line, area, minVal, maxVal, baseY };
  }

  formatDate(raw: string): string {
    return raw.slice(0, 16).replace('T', ' ');
  }
}
