import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import type { Candle, PaperPosition } from '../../models/trading.models';

function calcEma(values: number[], period: number): number[] {
  if (!values.length) return [];
  const k = 2 / (period + 1);
  const out = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function calcVwap(candles: Candle[]): number[] {
  let pv = 0;
  let vol = 0;
  return candles.map((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    const v = Math.max(c.volume, 1);
    pv += tp * v;
    vol += v;
    return pv / vol;
  });
}

@Component({
  selector: 'app-candle-chart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './candle-chart.component.html',
})
export class CandleChartComponent {
  @Input() candles: Candle[] = [];
  @Input() position: PaperPosition | null = null;
  @Input() showVwap = true;
  @Input() showEma = true;
  @Input() showOrb = true;
  @Input() height = 360;

  hoverIdx: number | null = null;
  readonly width = 920;
  readonly padLeft = 14;
  readonly padRight = 72;
  readonly padTop = 18;
  readonly padBottom = 28;
  readonly volHeight = 56;

  get plotW(): number {
    return this.width - this.padLeft - this.padRight;
  }

  get priceH(): number {
    return this.height - this.padTop - this.padBottom - this.volHeight - 10;
  }

  get computed() {
    if (!this.candles.length) return null;
    const closes = this.candles.map((c) => c.close);
    const e9 = calcEma(closes, 9);
    const e21 = calcEma(closes, 21);
    const vwap = calcVwap(this.candles);
    const orbBars = Math.min(3, Math.max(1, Math.floor(this.candles.length / 3)));
    const orbHigh = Math.max(...this.candles.slice(0, orbBars).map((c) => c.high));
    const orbLow = Math.min(...this.candles.slice(0, orbBars).map((c) => c.low));

    let minP = Math.min(...this.candles.map((c) => c.low));
    let maxP = Math.max(...this.candles.map((c) => c.high));
    if (this.position) {
      minP = Math.min(minP, this.position.entry_price, this.position.stop_loss, this.position.target_price);
      maxP = Math.max(maxP, this.position.entry_price, this.position.stop_loss, this.position.target_price);
    }
    const spread = Math.max(maxP - minP, minP * 0.004);
    minP -= spread * 0.08;
    maxP += spread * 0.08;
    const maxVol = Math.max(...this.candles.map((c) => c.volume), 1);
    const xStep = this.plotW / Math.max(this.candles.length, 1);
    const candleW = Math.max(2.5, Math.min(10, xStep * 0.62));
    const volTop = this.padTop + this.priceH + 12;
    const priceTicks = Array.from({ length: 5 }, (_, idx) => minP + ((maxP - minP) * idx) / 4);
    const timeTickIndices = [
      0,
      Math.floor(this.candles.length * 0.25),
      Math.floor(this.candles.length * 0.5),
      Math.floor(this.candles.length * 0.75),
      this.candles.length - 1,
    ].filter((v, i, a) => a.indexOf(v) === i && v >= 0 && v < this.candles.length);

    return {
      e9,
      e21,
      vwap,
      orbHigh,
      orbLow,
      minP,
      maxP,
      maxVol,
      xStep,
      candleW,
      volTop,
      priceTicks,
      timeTickIndices,
    };
  }

  get activeIdx(): number {
    return this.hoverIdx !== null && this.hoverIdx < this.candles.length
      ? this.hoverIdx
      : Math.max(0, this.candles.length - 1);
  }

  xAt(i: number, xStep: number): number {
    return this.padLeft + i * xStep + xStep / 2;
  }

  yPrice(p: number, minP: number, maxP: number): number {
    return this.padTop + ((maxP - p) / Math.max(maxP - minP, 0.01)) * this.priceH;
  }

  yVol(v: number, volTop: number, maxVol: number): number {
    return volTop + this.volHeight - (v / maxVol) * this.volHeight;
  }

  polyline(arr: number[], xStep: number, minP: number, maxP: number): string {
    return arr.map((v, i) => `${this.xAt(i, xStep).toFixed(1)},${this.yPrice(v, minP, maxP).toFixed(1)}`).join(' ');
  }

  orbBoxHeight(orbTopY: number, orbBotY: number): number {
    return Math.max(1, Math.abs(orbBotY - orbTopY));
  }

  formatTimeHeader(c: Candle): string {
    if (c.date && !c.time.includes(c.date)) {
      return `${c.date} ${c.time}`;
    }
    return c.time;
  }

  formatAxisTick(c: Candle): string {
    if (c.time.includes(' ')) {
      const [d, t] = c.time.split(' ');
      return `${d.slice(5)} ${t}`;
    }
    return c.time;
  }

  onMouseMove(e: MouseEvent, xStep: number): void {
    const svg = e.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * this.width;
    const idx = Math.floor((relX - this.padLeft) / xStep);
    if (idx >= 0 && idx < this.candles.length) {
      this.hoverIdx = idx;
    }
  }
}
