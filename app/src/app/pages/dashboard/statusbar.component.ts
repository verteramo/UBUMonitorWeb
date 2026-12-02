/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

/** Interval in milliseconds for refreshing the relative "last update" label. */
const LAST_UPDATE_TICK_MS = 60_000;

/**
 * Dashboard statusbar component displaying site/course context, refresh action,
 * relative update time, and external documentation links.
 */
@Component({
  selector: 'app-statusbar',
  imports: [MatIconModule, MatButtonModule, MatTooltipModule, SecondsPipe],
  host: {
    class: 'primary-container-surface',
  },
  styles: `
    :host {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      height: var(--app-statusbar-height);
      padding: 0 12px;
      overflow: hidden;
      font-size: 12px;
      line-height: 1;
      flex: 0 0 auto;
      position: relative;
      z-index: 20;
      border-top: 1px solid var(--app-chrome-border);
      box-shadow: var(--app-shadow);

      --mat-icon-button-state-layer-size: 24px;
      --mat-icon-button-icon-size: 16px;
      --mdc-icon-button-state-layer-size: 24px;
      --mdc-icon-button-icon-size: 16px;
      --mat-text-button-container-height: 22px;
      --mdc-text-button-container-height: 22px;
    }

    .status-left {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
    }

    .status-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 0 0 auto;
      white-space: nowrap;
    }

    .host-name,
    .status-text {
      flex: 0 1 auto;
      min-width: 40px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @keyframes spin-reverse {
      from {
        transform: rotate(360deg);
      }
      to {
        transform: rotate(0deg);
      }
    }

    .is-spinning {
      animation: spin-reverse 1s linear infinite;
    }

    a[matButton],
    a[matIconButton] {
      color: inherit;
      text-decoration: none;
    }

    ::ng-deep {
      a[matButton].mat-mdc-button {
        display: inline-flex;
        align-items: center;
        max-width: 100%;
        height: 22px;
        min-height: 22px;
        min-width: 0;
        padding: 0 6px;
        overflow: hidden;
        font-size: 12px;
        line-height: 22px;
        border-radius: var(--app-radius-sm);

        .mdc-button__label {
          display: block;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .mat-mdc-button-touch-target {
          height: 22px;
        }
      }

      button[matIconButton].mat-mdc-icon-button,
      a[matIconButton].mat-mdc-icon-button {
        width: 24px;
        height: 24px;
        padding: 0;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;

        mat-icon {
          font-size: 16px;
          width: 16px;
          height: 16px;
          line-height: 16px;
        }

        .mat-mdc-button-touch-target {
          width: 24px;
          height: 24px;
        }
      }
    }
  `,
  template: `
    <div class="status-left">
      <span class="host-name">
        <a
          matButton
          target="_blank"
          rel="noopener noreferrer"
          [href]="user().siteUrl"
          [attr.aria-label]="
            user().siteName + (user().siteRelease ? ' — ' + user().siteRelease : '')
          "
        >
          {{ user().siteName }}
        </a>
      </span>
      <span class="app-bar-divider" aria-hidden="true"></span>
      <span class="status-text" [attr.aria-label]="course().category">{{ course().category }}</span>
      <span class="app-bar-divider" aria-hidden="true"></span>
      <span class="status-text" [attr.aria-label]="course().name">{{ course().name }}</span>
    </div>

    <div class="status-right">
      <span [attr.data-tick]="tick()" i18n>
        Last update: {{ lastUpdate() | seconds: 'relative' }}
      </span>

      <button
        matIconButton
        type="button"
        [disabled]="isRefreshing()"
        (click)="onRefresh()"
        i18n-matTooltip
        matTooltip="Refresh"
        i18n-aria-label
        aria-label="Refresh"
      >
        <mat-icon [class.is-spinning]="isRefreshing()" aria-hidden="true">sync</mat-icon>
      </button>

      <span class="app-bar-divider" aria-hidden="true"></span>

      <a
        matIconButton
        target="_blank"
        rel="noopener noreferrer"
        i18n-matTooltip
        matTooltip="User manual"
        i18n-aria-label
        aria-label="User manual"
        href="https://ubumonitordocs.readthedocs.io/es/latest/"
      >
        <mat-icon aria-hidden="true">menu_book</mat-icon>
      </a>

      <a
        matIconButton
        target="_blank"
        rel="noopener noreferrer"
        i18n-matTooltip
        matTooltip="Repository"
        i18n-aria-label
        aria-label="Repository"
        href="https://github.com/verteramo/UBUMonitorWeb"
      >
        <mat-icon aria-hidden="true">code</mat-icon>
      </a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusbarComponent {
  private readonly destroyRef = inject(DestroyRef);

  /** Authenticated Moodle user context. */
  readonly user = input.required<User>();

  /** Selected course context. */
  readonly course = input.required<Course>();

  /** Last dataset synchronization timestamp in Unix seconds. */
  readonly lastUpdate = input.required<number>();

  /** Whether a dataset reload is currently in progress. */
  readonly isRefreshing = input<boolean>(false);

  /** Dataset refresh event. */
  readonly refresh = output<void>();

  /** Periodic counter triggering relative time pipe re-evaluation. */
  protected readonly tick = signal(0);

  constructor() {
    const timer = setInterval(() => {
      this.tick.update((value) => value + 1);
    }, LAST_UPDATE_TICK_MS);

    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
    });
  }

  /**
   * Emits the dataset refresh event.
   */
  protected onRefresh(): void {
    this.refresh.emit();
  }
}
