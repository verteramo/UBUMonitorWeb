/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, HostListener, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogClose, MatDialogContent, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * Reusable desktop-style dialog shell with brand chrome header, scrollable body, and action footer.
 */
@Component({
  selector: 'app-modal-window',
  standalone: true,
  imports: [MatButtonModule, MatDialogClose, MatDialogContent, MatIconModule, MatTooltipModule],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      border: 1px solid var(--app-card-border);
      border-radius: var(--app-radius);
      overflow: hidden;
    }

    .window-header {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 12px 14px 12px 20px;
      border-bottom: 1px solid var(--app-chrome-border);
    }

    .header-content {
      display: flex;
      align-items: center;
      gap: 14px;
      flex: 1;
      min-width: 0;
    }

    .window-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      font-size: 15px;
      font-weight: 600;
      line-height: 1.3;

      mat-icon {
        flex-shrink: 0;
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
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
        transform 120ms ease;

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
      }

      &:active {
        background-color: #e0443e;
        transform: scale(0.95);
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
      max-height: calc(85vh - 56px);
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
    <header class="window-header primary-container-surface">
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

      <button
        matDialogClose
        type="button"
        class="close-btn"
        matTooltip="Close"
        i18n-matTooltip="@@shared.mattooltip"
        i18n-aria-label="@@common.close"
        aria-label="Close"
      >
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
  /** Optional header title text. */
  readonly title = input<string>();

  /** Optional Material icon displayed before the header title. */
  readonly icon = input<string>();

  private readonly dialogRef = inject(MatDialogRef<ModalWindowComponent>);

  @HostListener('window:keydown', ['$event'])
  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.dialogRef.close();
    }
  }
}
