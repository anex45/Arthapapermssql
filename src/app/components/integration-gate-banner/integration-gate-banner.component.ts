import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ArrowRight, KeyRound, LucideAngularModule, Play } from 'lucide-angular';
import type { AuthUser } from '../../models/trading.models';

@Component({
  selector: 'app-integration-gate-banner',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './integration-gate-banner.component.html',
  styleUrl: './integration-gate-banner.component.css',
})
export class IntegrationGateBannerComponent {
  readonly KeyRoundIcon = KeyRound;
  readonly ArrowRightIcon = ArrowRight;
  readonly PlayIcon = Play;

  @Input({ required: true }) user!: AuthUser;
  @Input() unlocking = false;

  @Output() configure = new EventEmitter<void>();
  @Output() unlockReplay = new EventEmitter<void>();
}
