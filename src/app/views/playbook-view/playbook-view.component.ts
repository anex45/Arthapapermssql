import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckSquare, LucideAngularModule, Plus, RotateCcw, Square, Trash2 } from 'lucide-angular';
import { ApiService } from '../../services/api.service';
import type { OverviewPayload } from '../../models/trading.models';

interface RoutineItem {
  id: number;
  phase: string;
  title: string;
  detail: string;
  completed: number;
  sort_order: number;
}

interface PlaybookNote {
  id: number;
  title: string;
  category: string;
  symbol: string;
  content: string;
  created_at: string;
  updated_at: string;
}

const NOTE_CATEGORIES = ['Pre-Market', 'Setup', 'Mistake', 'Lesson', 'Idea'];
const ROUTINE_PHASES = ['Pre-Market', 'Live Session', 'Post-Market'];

@Component({
  selector: 'app-playbook-view',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './playbook-view.component.html',
  styleUrl: './playbook-view.component.css',
})
export class PlaybookViewComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly CheckSquareIcon = CheckSquare;
  readonly PlusIcon = Plus;
  readonly RotateCcwIcon = RotateCcw;
  readonly SquareIcon = Square;
  readonly Trash2Icon = Trash2;
  readonly noteCategories = NOTE_CATEGORIES;
  readonly routinePhases = ROUTINE_PHASES;
  readonly filterCats = ['ALL', ...NOTE_CATEGORIES];

  @Input({ required: true }) overview!: OverviewPayload;
  @Output() toast = new EventEmitter<{ msg: string; isError?: boolean }>();

  routines: RoutineItem[] = [];
  notes: PlaybookNote[] = [];

  rtPhase = 'Pre-Market';
  rtTitle = '';

  title = '';
  category = 'Lesson';
  symbol = '';
  content = '';
  filterCat = 'ALL';
  search = '';

  ngOnInit(): void {
    void this.loadAll();
  }

  async loadAll(): Promise<void> {
    try {
      const [rt, pb] = await Promise.all([
        this.api.request<{ routines: RoutineItem[] }>('/api/routines'),
        this.api.request<{ notes: PlaybookNote[] }>('/api/playbook'),
      ]);
      this.routines = rt.routines || [];
      this.notes = pb.notes || [];
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  get completedCount(): number {
    return this.routines.filter((r) => Boolean(r.completed)).length;
  }

  get pct(): number {
    return this.routines.length ? Math.round((this.completedCount / this.routines.length) * 100) : 0;
  }

  routinesByPhase(phase: string): RoutineItem[] {
    return this.routines.filter((r) => r.phase === phase);
  }

  get filteredNotes(): PlaybookNote[] {
    const q = this.search.trim().toLowerCase();
    return this.notes.filter((n) => {
      if (this.filterCat !== 'ALL' && n.category !== this.filterCat) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.symbol.toLowerCase().includes(q)
      );
    });
  }

  async handleToggleRoutine(item: RoutineItem): Promise<void> {
    try {
      await this.api.request(`/api/routines/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !item.completed }),
      });
      await this.loadAll();
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleAddRoutine(): Promise<void> {
    if (!this.rtTitle.trim()) return;
    try {
      await this.api.request('/api/routines', {
        method: 'POST',
        body: JSON.stringify({ phase: this.rtPhase, title: this.rtTitle }),
      });
      this.rtTitle = '';
      await this.loadAll();
      this.toast.emit({ msg: 'Added routine checklist item.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleDeleteRoutine(id: number): Promise<void> {
    try {
      await this.api.request(`/api/routines/${id}`, { method: 'DELETE' });
      await this.loadAll();
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleResetRoutines(): Promise<void> {
    try {
      await this.api.request('/api/routines/reset', { method: 'POST' });
      await this.loadAll();
      this.toast.emit({ msg: 'Checklist reset for a fresh trading session.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleAddNote(): Promise<void> {
    if (!this.title.trim() || !this.content.trim()) {
      this.toast.emit({ msg: 'Enter both a title and note content.', isError: true });
      return;
    }
    try {
      await this.api.request('/api/playbook', {
        method: 'POST',
        body: JSON.stringify({
          title: this.title,
          category: this.category,
          symbol: this.symbol,
          content: this.content,
        }),
      });
      this.title = '';
      this.content = '';
      this.symbol = '';
      await this.loadAll();
      this.toast.emit({ msg: 'Saved note to your Playbook.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  async handleDeleteNote(id: number): Promise<void> {
    try {
      await this.api.request(`/api/playbook/${id}`, { method: 'DELETE' });
      await this.loadAll();
      this.toast.emit({ msg: 'Deleted note.' });
    } catch (err) {
      this.toast.emit({ msg: (err as Error).message, isError: true });
    }
  }

  formatNoteDate(iso: string): string {
    return new Date(iso).toLocaleString();
  }
}
