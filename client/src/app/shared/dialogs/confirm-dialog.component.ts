/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';

/**
 * Configuration payload for {@link ConfirmDialogComponent}.
 */
export type ConfirmDialogData = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: string;
  destructive?: boolean;
};

/**
 * Reusable confirmation modal dialog returning `true` on confirmation or `false` on cancel.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatButtonModule, MatIconModule, ModalWindowComponent],
  styles: `
    .confirm-message {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
      line-height: 1.5;
    }

    .destructive-btn {
      --mat-button-filled-container-color: var(--mat-sys-error);
      --mat-button-filled-label-text-color: var(--mat-sys-on-error);
    }
  `,
  template: `
    <app-modal-window [title]="data.title" [icon]="data.confirmIcon ?? 'help_outline'">
      <p class="confirm-message">{{ data.message }}</p>

      <ng-container modalActions>
        <button mat-button type="button" (click)="onCancel()">
          {{ data.cancelLabel ?? defaultCancelLabel }}
        </button>
        <button
          mat-flat-button
          type="button"
          [class.destructive-btn]="data.destructive"
          (click)="onConfirm()"
        >
          @if (data.confirmIcon) {
            <mat-icon aria-hidden="true">{{ data.confirmIcon }}</mat-icon>
          }
          {{ data.confirmLabel ?? defaultConfirmLabel }}
        </button>
      </ng-container>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<ConfirmDialogComponent, boolean>);
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);

  protected readonly defaultConfirmLabel = $localize`:@@common.confirm:Confirm`;
  protected readonly defaultCancelLabel = $localize`:@@common.cancel:Cancel`;

  /** Closes the dialog emitting `false`. */
  protected onCancel(): void {
    this.dialogRef.close(false);
  }

  /** Closes the dialog emitting `true`. */
  protected onConfirm(): void {
    this.dialogRef.close(true);
  }
}
