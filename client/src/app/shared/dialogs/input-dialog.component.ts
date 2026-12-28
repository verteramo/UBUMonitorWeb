/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';

/**
 * Configuration payload for {@link InputDialogComponent}.
 */
export type InputDialogData = {
  title: string;
  label: string;
  value?: string;
  icon?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: string;
  placeholder?: string;
  required?: boolean;
};

/**
 * Reusable text-input modal dialog returning the trimmed string on confirmation or `null` on cancel.
 */
@Component({
  selector: 'app-input-dialog',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ModalWindowComponent,
  ],
  styles: `
    .input-form {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: min(360px, 80vw);
    }
  `,
  template: `
    <app-modal-window [title]="data.title" [icon]="data.icon ?? 'edit'">
      <form id="input-dialog-form" class="input-form" (ngSubmit)="onConfirm()">
        <mat-form-field appearance="outline" class="app-compact-field">
          <mat-label>{{ data.label }}</mat-label>
          <input
            matInput
            type="text"
            name="value"
            [ngModel]="value()"
            (ngModelChange)="value.set($event)"
            [placeholder]="data.placeholder ?? ''"
            [required]="isRequired"
            autocomplete="off"
          />
        </mat-form-field>
      </form>

      <ng-container modalActions>
        <button mat-button type="button" (click)="onCancel()">
          {{ data.cancelLabel ?? defaultCancelLabel }}
        </button>
        <button
          mat-flat-button
          type="submit"
          form="input-dialog-form"
          [disabled]="isRequired && !value().trim()"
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
export class InputDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<InputDialogComponent, string | null>);
  protected readonly data = inject<InputDialogData>(MAT_DIALOG_DATA);

  protected readonly isRequired = this.data.required ?? true;
  protected readonly value = signal(this.data.value ?? '');

  protected readonly defaultConfirmLabel = $localize`:@@common.confirm:Confirm`;
  protected readonly defaultCancelLabel = $localize`:@@common.cancel:Cancel`;

  /** Closes the dialog without returning a value. */
  protected onCancel(): void {
    this.dialogRef.close(null);
  }

  /** Trims and emits the entered value when valid. */
  protected onConfirm(): void {
    const trimmed = this.value().trim();
    if (this.isRequired && !trimmed) {
      return;
    }
    this.dialogRef.close(trimmed);
  }
}
