/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { AboutDialogComponent } from '@shared/dialogs/about-dialog.component';

/** Interval in milliseconds for refreshing the elapsed time counter. */
const LAST_UPDATE_TICK_MS = 1_000;

/**
 * Dashboard statusbar component displaying site/course context, refresh action,
 * elapsed time since last synchronization, user manual link, and application info modal trigger.
 */
@Component({
  selector: 'app-statusbar',
  imports: [MatIconModule, MatButtonModule, MatDialogModule, MatTooltipModule, DatePipe],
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
      font-variant-numeric: tabular-nums;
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
      @if (activeSnapshot()) {
        <span i18n="@@dashboard.snapshot"
          >Snapshot: {{ lastUpdate() | date: 'dd/MM/yy HH:mm' }}</span
        >
      } @else {
        <span i18n="@@dashboard.lastUpdate"
          >Last update: {{ elapsedMs() | date: 'HH:mm:ss' : 'UTC' }}</span
        >

        <button
          matIconButton
          type="button"
          [disabled]="isRefreshing()"
          (click)="onRefresh()"
          i18n-matTooltip="@@common.refresh"
          matTooltip="Refresh"
          i18n-aria-label="@@common.refresh"
          aria-label="Refresh"
        >
          <mat-icon [class.is-spinning]="isRefreshing()" aria-hidden="true">sync</mat-icon>
        </button>
      }

      <span class="app-bar-divider" aria-hidden="true"></span>

      <a
        matIconButton
        target="_blank"
        rel="noopener noreferrer"
        i18n-matTooltip="@@common.userManual"
        matTooltip="User manual"
        i18n-aria-label="@@common.userManual"
        aria-label="User manual"
        href="https://ubumonitordocs.readthedocs.io/es/latest/"
      >
        <mat-icon aria-hidden="true">menu_book</mat-icon>
      </a>

      <button
        matIconButton
        type="button"
        (click)="onOpenAbout()"
        i18n-matTooltip="@@common.about"
        matTooltip="About"
        i18n-aria-label="@@common.about"
        aria-label="About"
      >
        <mat-icon aria-hidden="true">info</mat-icon>
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusbarComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);

  /** Authenticated Moodle user context. */
  readonly user = input.required<User>();

  /** Selected course context. */
  readonly course = input.required<Course>();

  /** Last dataset synchronization timestamp in milliseconds (`Date.now()`). */
  readonly lastUpdate = input.required<number>();

  /** Active snapshot label, or `null` when viewing live Moodle data. */
  readonly activeSnapshot = input<string | null>(null);

  /** Whether a dataset reload is currently in progress. */
  readonly isRefreshing = input<boolean>(false);

  /** Dataset refresh event. */
  readonly refresh = output<void>();

  /** Current timestamp in milliseconds, reset on new [lastUpdate] and updated every second. */
  private readonly now = linkedSignal(() => {
    this.lastUpdate();
    return Date.now();
  });

  /** Elapsed milliseconds since [lastUpdate]. */
  protected elapsedMs(): number {
    return Math.max(0, this.now() - this.lastUpdate());
  }

  constructor() {
    const timer = setInterval(() => {
      this.now.set(Date.now());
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

  /**
   * Opens the application metadata and repository modal.
   */
  protected onOpenAbout(): void {
    this.dialog.open(AboutDialogComponent, {
      width: '90vw',
      maxWidth: '600px',
    });
  }
}
