import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { InrPipe } from '../../pipes/inr.pipe';
import type { NseCharges } from '../../models/trading.models';

interface FeeCalcResult {
  capital_1x: number;
  margin_required: number;
  breakdown: NseCharges;
  solved_target: {
    target_price: number;
    move_points: number;
    move_pct: number;
    gross_needed: number;
    charges: NseCharges;
  };
}

@Component({
  selector: 'app-fee-calculator-view',
  standalone: true,
  imports: [CommonModule, FormsModule, InrPipe],
  templateUrl: './fee-calculator-view.component.html',
  styleUrl: './fee-calculator-view.component.css',
})
export class FeeCalculatorViewComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private timer: ReturnType<typeof setTimeout> | null = null;

  entryPrice = '2486';
  exitPrice = '2496';
  qty = '15';
  direction: 'BUY' | 'SHORT' = 'BUY';
  slippageBps = '5';
  targetNet = '100';
  leverage = 5;

  result: FeeCalcResult | null = null;

  ngOnInit(): void {
    this.scheduleCalc();
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  setDirection(dir: 'BUY' | 'SHORT'): void {
    this.direction = dir;
    this.scheduleCalc();
  }

  scheduleCalc(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.api
        .request<FeeCalcResult>('/api/fees/calculate', {
          method: 'POST',
          body: JSON.stringify({
            entry_price: Number(this.entryPrice) || 0,
            exit_price: Number(this.exitPrice) || 0,
            qty: Number(this.qty) || 1,
            direction: this.direction,
            slippage_bps: Number(this.slippageBps) || 0,
            target_net_profit: Number(this.targetNet) || 100,
            leverage: this.leverage,
          }),
        })
        .then((res) => {
          this.result = res;
        })
        .catch(() => null);
    }, 150);
  }

  get chargeRows(): Array<{ label: string; value: number }> {
    const b = this.result?.breakdown;
    if (!b) return [];
    return [
      { label: 'Total Turnover (Buy + Sell)', value: b.total_turnover },
      { label: 'Brokerage (min ₹20 or 0.03% per leg)', value: b.brokerage },
      { label: 'STT (0.025% on Sell leg)', value: b.stt },
      { label: 'NSE Exchange Transaction Charge (0.00297%)', value: b.exchange_txn },
      { label: 'SEBI Turnover Fees (₹10 / crore)', value: b.sebi },
      { label: 'Stamp Duty (0.003% on Buy leg)', value: b.stamp_duty },
      { label: 'GST (18% on Brokerage + Exchange + SEBI)', value: b.gst },
      { label: `Paper Slippage (${this.slippageBps} bps round-turn)`, value: b.slippage },
    ];
  }
}
