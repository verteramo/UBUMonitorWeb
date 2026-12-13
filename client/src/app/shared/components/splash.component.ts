/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';

/**
 * Full-viewport splash screen displayed during initial application and session
 * settings hydration to prevent visual flashes across theme, palette, or locale transitions.
 */
@Component({
  selector: 'app-splash',
  imports: [MatProgressBarModule],
  template: `
    <div class="splash-shell" role="status" aria-live="polite" [attr.aria-label]="label()">
      <div class="splash-card">
        <img
          class="splash-logo"
          src="/assets/icons/icon-192x192.png"
          alt="UBUMonitor"
          width="64"
          height="64"
        />
        <div class="splash-progress">
          <mat-progress-bar mode="indeterminate" />
        </div>
        @if (label()) {
          <span class="splash-label">{{ label() }}</span>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 9999;
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
    }

    .splash-shell {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      padding: 24px;
    }

    .splash-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
      width: min(260px, 80vw);
      animation: splash-fade-in 180ms ease-out both;
    }

    .splash-logo {
      border-radius: 16px;
      object-fit: contain;
    }

    .splash-progress {
      width: 100%;
      border-radius: 999px;
      overflow: hidden;
    }

    .splash-label {
      font: var(--mat-sys-body-medium);
      color: var(--mat-sys-on-surface-variant);
      text-align: center;
    }

    @keyframes splash-fade-in {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplashComponent {
  /** Optional localized status caption displayed below the progress bar. */
  readonly label = input<string>('');
}
