import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { ArrowRight, CheckCircle2, Circle, LucideAngularModule, Trophy } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import type { NavTab, OverviewPayload } from '../../models/trading.models';

interface ChallengeItem {
  id: string;
  title: string;
  tier: string;
  description: string;
  completed: boolean;
  progress: string;
  action_tab: NavTab;
  action_label: string;
}

interface ChallengesPayload {
  completed_count: number;
  total_count: number;
  completion_pct: number;
  challenges: ChallengeItem[];
}

@Component({
  selector: 'app-challenges-view',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './challenges-view.component.html',
  styleUrl: './challenges-view.component.css',
})
export class ChallengesViewComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);

  readonly ArrowRightIcon = ArrowRight;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly CircleIcon = Circle;
  readonly TrophyIcon = Trophy;

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() navigate = new EventEmitter<NavTab>();
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  data: ChallengesPayload | null = null;
  private lastSig = '';

  ngOnInit(): void {
    void this.loadChallenges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overview'] && this.overview) {
      const sig = `${this.overview.stats.closed_trades_count}|${this.overview.recent_decisions.length}`;
      if (sig !== this.lastSig) {
        this.lastSig = sig;
        void this.loadChallenges();
      }
    }
  }

  async loadChallenges(): Promise<void> {
    try {
      this.data = await this.api.request<ChallengesPayload>('/api/challenges');
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }
}
