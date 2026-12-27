import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ArrowRight,
  CandlestickChart,
  Command,
  LucideAngularModule,
  type LucideIconData,
  Moon,
  Play,
  Search,
  ShieldAlert,
  Square,
  Sun,
  X,
} from 'lucide-angular';
import type { NavTab, UniverseStock } from '../../models/trading.models';

export interface PaletteNavItem {
  id: NavTab;
  label: string;
  group: string;
  icon: LucideIconData;
}

interface PaletteAction {
  key: string;
  section: string;
  showSection: boolean;
  title: string;
  meta: string;
  keywords: string;
  icon: LucideIconData;
  danger?: boolean;
  run: () => void;
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './command-palette.component.html',
  styleUrl: './command-palette.component.css',
})
export class CommandPaletteComponent implements OnChanges {
  readonly SearchIcon = Search;
  readonly XIcon = X;
  readonly ArrowRightIcon = ArrowRight;
  readonly CommandIcon = Command;

  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  @Input() open = false;
  @Input() navItems: PaletteNavItem[] = [];
  @Input() universe: UniverseStock[] = [];
  @Input() darkMode = true;

  @Output() closed = new EventEmitter<void>();
  @Output() navigateTo = new EventEmitter<{ tab: NavTab; symbol?: string }>();
  @Output() toggleTheme = new EventEmitter<void>();
  @Output() stepReplay = new EventEmitter<void>();
  @Output() squareOffAll = new EventEmitter<void>();
  @Output() killSwitch = new EventEmitter<void>();

  query = '';
  activeIndex = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open'] && this.open) {
      this.query = '';
      this.activeIndex = 0;
      window.setTimeout(() => this.searchInput?.nativeElement?.focus(), 20);
    }
  }

  get filtered(): PaletteAction[] {
    const pages: Omit<PaletteAction, 'showSection'>[] = this.navItems.map((item) => ({
      key: `nav-${item.id}`,
      section: 'Pages',
      title: item.label,
      meta: item.group,
      keywords: `${item.label} ${item.group} ${item.id}`.toLowerCase(),
      icon: item.icon,
      run: () => {
        this.navigateTo.emit({ tab: item.id });
        this.closed.emit();
      },
    }));

    const stocks: Omit<PaletteAction, 'showSection'>[] = this.universe.map((u) => {
      const chg = u.change_pct ?? 0;
      return {
        key: `sym-${u.symbol}`,
        section: 'NSE Instruments',
        title: `${u.symbol} · ${u.name}`,
        meta: `${u.sector} · ₹${u.ltp.toFixed(1)} (${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%)`,
        keywords: `${u.symbol} ${u.name} ${u.sector} chart live replay`.toLowerCase(),
        icon: CandlestickChart,
        run: () => {
          this.navigateTo.emit({ tab: 'terminal', symbol: u.symbol });
          this.closed.emit();
        },
      };
    });

    const quick: Omit<PaletteAction, 'showSection'>[] = [
      {
        key: 'act-theme',
        section: 'Quick Actions',
        title: this.darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        meta: 'Appearance',
        keywords: 'theme dark light color mode toggle',
        icon: this.darkMode ? Sun : Moon,
        run: () => {
          this.toggleTheme.emit();
          this.closed.emit();
        },
      },
      {
        key: 'act-step',
        section: 'Quick Actions',
        title: 'Step Replay +1 Bar',
        meta: 'Market Simulator',
        keywords: 'step replay next bar tick candle forward',
        icon: Play,
        run: () => {
          this.stepReplay.emit();
          this.closed.emit();
        },
      },
      {
        key: 'act-squareoff',
        section: 'Quick Actions',
        title: 'Square Off All Open Paper Positions',
        meta: 'Requires confirmation',
        keywords: 'square off close exit all positions flatten',
        icon: Square,
        danger: true,
        run: () => {
          this.closed.emit();
          this.squareOffAll.emit();
        },
      },
      {
        key: 'act-kill',
        section: 'Quick Actions',
        title: 'Engage Emergency Kill Switch',
        meta: 'Requires confirmation',
        keywords: 'kill switch emergency lock pause stop risk',
        icon: ShieldAlert,
        danger: true,
        run: () => {
          this.closed.emit();
          this.killSwitch.emit();
        },
      },
    ];

    const all = [...pages, ...quick, ...stocks];
    const q = this.query.trim().toLowerCase();
    const list = q
      ? all.filter((a) => a.keywords.includes(q) || a.title.toLowerCase().includes(q))
      : all;

    let prevSec = '';
    return list.map((item) => {
      const showSection = item.section !== prevSec;
      prevSec = item.section;
      return { ...item, showSection };
    });
  }

  get safeIndex(): number {
    const len = this.filtered.length;
    return Math.min(this.activeIndex, Math.max(0, len - 1));
  }

  onQueryChange(): void {
    this.activeIndex = 0;
  }

  onKeyDown(e: KeyboardEvent): void {
    const items = this.filtered;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.activeIndex = items.length ? (this.activeIndex + 1) % items.length : 0;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activeIndex = items.length ? (this.activeIndex - 1 + items.length) % items.length : 0;
    } else if (e.key === 'Enter' && items[this.safeIndex]) {
      e.preventDefault();
      items[this.safeIndex].run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.closed.emit();
    }
  }
}
