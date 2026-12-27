import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

export interface SubTabOption<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

@Component({
  selector: 'app-sub-tab-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './sub-tab-bar.component.html',
  styleUrl: './sub-tab-bar.component.css',
})
export class SubTabBarComponent<T extends string = string> {
  @Input({ required: true }) tabs: Array<SubTabOption<T>> = [];
  @Input({ required: true }) active!: T;
  @Output() tabChange = new EventEmitter<T>();

  select(id: T): void {
    this.tabChange.emit(id);
  }
}
