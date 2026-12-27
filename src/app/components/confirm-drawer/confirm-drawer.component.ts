import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AlertTriangle, LucideAngularModule, X } from 'lucide-angular';

@Component({
  selector: 'app-confirm-drawer',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './confirm-drawer.component.html',
  styleUrl: './confirm-drawer.component.css',
})
export class ConfirmDrawerComponent {
  readonly AlertTriangleIcon = AlertTriangle;
  readonly XIcon = X;

  @Input() open = false;
  @Input() title = '';
  @Input() description = '';
  @Input() confirmLabel = 'Confirm';
  @Input() danger = true;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
