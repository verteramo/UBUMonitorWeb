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
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { TimeAgoPipe } from '../../core/pipes/time-ago.pipe';

/** Dashboard statusbar component. */
@Component({
  selector: 'app-statusbar',
  standalone: true,
  imports: [MatIconModule, MatButtonModule, TimeAgoPipe],
  host: {
    class: 'primary-container-surface',
  },
  styles: `
    :host {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      height: 28px;
      padding: 0 12px;
      overflow: hidden;
      font-size: 12px;
      line-height: 1;
      flex: 0 0 auto;
      position: relative;
      z-index: 20;
      background-color: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      border-top: 1px solid
        color-mix(in srgb, var(--mat-sys-on-primary-container) 24%, var(--mat-sys-outline) 50%);
      box-shadow:
        inset 0 1px 0 color-mix(in srgb, #ffffff 12%, transparent),
        0 -1px 3px rgba(0, 0, 0, 0.1);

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

    .separator {
      flex-shrink: 0;
      user-select: none;
      color: color-mix(in srgb, var(--mat-sys-on-primary-container) 35%, transparent);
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
        border-radius: var(--app-radius-sm, 4px);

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
          [href]="user().siteUrl"
          [title]="user().siteName + (user().siteRelease ? ' — ' + user().siteRelease : '')"
        >
          {{ user().siteName }}
        </a>
      </span>
      <span class="separator">|</span>
      <span class="status-text" [title]="course().category">{{ course().category }}</span>
      <span class="separator">|</span>
      <span class="status-text" [title]="course().name">{{ course().name }}</span>
    </div>

    <div class="status-right">
      <span>Last update: {{ lastUpdate() | timeAgo }}</span>

      <button matIconButton (click)="refresh.emit()" i18n-title title="Update">
        <mat-icon>sync</mat-icon>
      </button>

      <span class="separator">|</span>

      <a
        matIconButton
        target="_blank"
        i18n-title
        title="User manual"
        href="https://ubumonitordocs.readthedocs.io/es/latest/"
      >
        <mat-icon>menu_book</mat-icon>
      </a>

      <a
        matIconButton
        target="_blank"
        i18n-title
        title="Repository"
        href="https://github.com/verteramo/UBUMonitorWeb"
      >
        <mat-icon>code</mat-icon>
      </a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusbarComponent {
  private destroyRef = inject(DestroyRef);

  /** Moodle login platform. */
  user = input.required<User>();

  /** Selected course. */
  course = input.required<Course>();

  /** Refresh event. */
  refresh = output<void>();

  /** Last update timestamp. */
  protected lastUpdate = signal(Date.now());

  constructor() {
    const timer = setInterval(() => {
      this.lastUpdate.set(Date.now());
    }, 60000);

    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
    });
  }
}
