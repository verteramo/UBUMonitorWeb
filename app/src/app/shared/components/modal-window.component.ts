/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogClose, MatDialogContent } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-modal-window',
  standalone: true,
  imports: [MatButtonModule, MatDialogClose, MatDialogContent, MatIconModule],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius);
      box-shadow:
        0 16px 40px rgba(0, 0, 0, 0.28),
        0 4px 12px rgba(0, 0, 0, 0.14);
      overflow: hidden;
    }

    .window-header {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 14px 12px 20px;
      background-color: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      border-bottom: 1px solid
        color-mix(in srgb, var(--mat-sys-primary) 28%, var(--mat-sys-outline-variant));
    }

    .header-content {
      --mat-sys-primary: var(--mat-sys-on-primary-container);
      --mat-sys-secondary: var(--mat-sys-on-primary-container);
      --mat-sys-tertiary: var(--mat-sys-on-primary-container);
      --mat-sys-outline: color-mix(in srgb, var(--mat-sys-on-primary-container) 78%, transparent);
      --mat-sys-on-surface: var(--mat-sys-on-primary-container);
      --mat-sys-on-surface-variant: color-mix(
        in srgb,
        var(--mat-sys-on-primary-container) 84%,
        transparent
      );

      display: flex;
      align-items: center;
      gap: 14px;
      flex: 1;
      min-width: 0;
      color: var(--mat-sys-on-primary-container) !important;

      ::ng-deep h1,
      ::ng-deep h2,
      ::ng-deep h3,
      ::ng-deep h4 {
        color: var(--mat-sys-on-primary-container) !important;
      }

      ::ng-deep a,
      ::ng-deep a:visited,
      ::ng-deep a:active,
      ::ng-deep mat-icon,
      ::ng-deep .mat-icon {
        color: color-mix(in srgb, var(--mat-sys-on-primary-container) 88%, transparent) !important;
      }

      ::ng-deep a:hover {
        color: var(--mat-sys-on-primary-container) !important;
        text-decoration: underline;
      }
    }

    .window-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      font-weight: 600;
      line-height: 1.3;
      color: var(--mat-sys-on-primary-container);

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--mat-sys-on-primary-container);
      }
    }

    .close-btn {
      flex-shrink: 0;
      align-self: flex-start;
      width: 20px;
      height: 20px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #e0443e;
      border-radius: 50%;
      background-color: #ff5f57;
      color: #4d0000;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease,
        transform 120ms ease,
        box-shadow 140ms ease;

      mat-icon {
        font-size: 13px;
        width: 13px;
        height: 13px;
        font-weight: 700;
      }

      &:hover {
        background-color: #ff473e;
        border-color: #c8322b;
        color: #2b0000;
        transform: scale(1.06);
        box-shadow: 0 2px 5px rgba(255, 95, 87, 0.4);
      }

      &:active {
        background-color: #e0443e;
        transform: scale(0.95);
        box-shadow: none;
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-on-primary-container);
        outline-offset: 2px;
      }
    }

    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
      min-width: 0;
      padding: 18px 20px 20px !important;
      margin: 0 !important;
      max-height: 78vh;
      overflow-x: hidden !important;
      overflow-y: auto;
      box-sizing: border-box;
      background-color: var(--mat-sys-surface);

      > * {
        min-width: 0;
      }
    }

    .window-footer {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 10px 20px;
      background-color: var(--mat-sys-surface-container);
      border-top: 1px solid var(--mat-sys-outline-variant);

      &:empty {
        display: none;
      }
    }
  `,
  template: `
    <header class="window-header">
      <div class="header-content">
        @if (title()) {
          <div class="window-title">
            @if (icon()) {
              <mat-icon>{{ icon() }}</mat-icon>
            }
            <span>{{ title() }}</span>
          </div>
        }
        <ng-content select="[modalHeader]" />
      </div>

      <button matDialogClose type="button" class="close-btn" i18n-title title="Close">
        <mat-icon>close</mat-icon>
      </button>
    </header>

    <mat-dialog-content>
      <ng-content />
    </mat-dialog-content>

    <footer class="window-footer">
      <ng-content select="[modalActions]" />
    </footer>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalWindowComponent {
  readonly title = input<string>();
  readonly icon = input<string>();
}
