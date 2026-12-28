/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';

/**
 * Input data accepted by {@link SnapshotDialogComponent}.
 */
export type SnapshotDialogData = {
  /** Pre-filled default snapshot name. */
  defaultName: string;
  /** Whether the user must provide a passphrase to encrypt the snapshot. */
  requiresPassphrase: boolean;
};

/**
 * Result emitted when {@link SnapshotDialogComponent} is confirmed.
 */
export type SnapshotDialogResult = {
  /** Trimmed snapshot name. */
  name: string;
  /** Trimmed passphrase, or `undefined` when not required. */
  passphrase?: string;
};

/**
 * Modal dialog for naming a new snapshot and optionally collecting an encryption passphrase.
 * Reuses {@link ModalWindowComponent} and keeps the Save action disabled until all required
 * fields contain non-blank text.
 */
@Component({
  selector: 'app-snapshot-dialog',
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    ModalWindowComponent,
  ],
  styles: `
    .snapshot-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-width: min(360px, 80vw);

      ::ng-deep .mat-mdc-form-field-text-prefix {
        display: inline-flex;
        align-items: center;
        padding-right: 8px;
      }

      .field-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        line-height: 18px;
        color: var(--mat-sys-on-surface-variant);
      }

      .toggle-visibility-btn {
        width: 32px;
        height: 32px;
        padding: 0;
        margin-right: 4px;

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          line-height: 18px;
          color: var(--mat-sys-on-surface-variant);
        }
      }
    }
  `,
  template: `
    <app-modal-window [title]="titleLabel" icon="save">
      <form id="snapshot-dialog-form" class="snapshot-form" (ngSubmit)="onConfirm()">
        <mat-form-field appearance="outline" class="app-compact-field" floatLabel="always">
          <mat-label i18n="@@shared.snapshotName">Snapshot name</mat-label>
          <span matTextPrefix>
            <mat-icon class="field-icon" aria-hidden="true">history</mat-icon>
          </span>
          <input
            matInput
            type="text"
            name="name"
            [ngModel]="name()"
            (ngModelChange)="name.set($event)"
            autocomplete="off"
          />
        </mat-form-field>

        @if (data.requiresPassphrase) {
          <mat-form-field appearance="outline" class="app-compact-field" floatLabel="always">
            <mat-label i18n="@@core.passphrase">Passphrase</mat-label>
            <span matTextPrefix>
              <mat-icon class="field-icon" aria-hidden="true">lock</mat-icon>
            </span>
            <input
              matInput
              [type]="hidePassphrase() ? 'password' : 'text'"
              name="passphrase"
              [ngModel]="passphrase()"
              (ngModelChange)="passphrase.set($event)"
              autocomplete="new-password"
            />
            <button
              matIconButton
              matIconSuffix
              type="button"
              class="toggle-visibility-btn"
              (click)="hidePassphrase.set(!hidePassphrase())"
              [attr.aria-label]="hidePassphrase() ? showPassphraseLabel : hidePassphraseLabel"
            >
              <mat-icon aria-hidden="true">
                {{ hidePassphrase() ? 'visibility' : 'visibility_off' }}
              </mat-icon>
            </button>
          </mat-form-field>
        }
      </form>

      <ng-container modalActions>
        <button mat-button type="button" (click)="onCancel()" i18n="@@common.cancel">Cancel</button>
        <button mat-flat-button type="submit" form="snapshot-dialog-form" [disabled]="!canSave()">
          <mat-icon aria-hidden="true">save</mat-icon>
          <span i18n="@@shared.save">Save</span>
        </button>
      </ng-container>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SnapshotDialogComponent {
  private readonly dialogRef =
    inject<MatDialogRef<SnapshotDialogComponent, SnapshotDialogResult>>(MatDialogRef);
  protected readonly data = inject<SnapshotDialogData>(MAT_DIALOG_DATA);

  protected readonly titleLabel = $localize`:@@shared.saveSnapshot:Save snapshot`;
  protected readonly showPassphraseLabel = $localize`:@@shared.showPassphrase:Show passphrase`;
  protected readonly hidePassphraseLabel = $localize`:@@shared.hidePassphrase:Hide passphrase`;

  /** Current snapshot name input value. */
  protected readonly name = signal(this.data.defaultName);

  /** Current passphrase input value. */
  protected readonly passphrase = signal('');

  /** Whether the passphrase input text is masked. */
  protected readonly hidePassphrase = signal(true);

  /** Whether all required fields are non-blank and the Save action can be submitted. */
  protected readonly canSave = computed(() => {
    const hasName = this.name().trim().length > 0;
    const hasPassphrase = !this.data.requiresPassphrase || this.passphrase().trim().length > 0;
    return hasName && hasPassphrase;
  });

  /** Closes the dialog without returning a result. */
  protected onCancel(): void {
    this.dialogRef.close();
  }

  /** Closes the dialog with the trimmed name and optional passphrase when valid. */
  protected onConfirm(): void {
    if (!this.canSave()) {
      return;
    }

    this.dialogRef.close({
      name: this.name().trim(),
      passphrase: this.data.requiresPassphrase ? this.passphrase().trim() : undefined,
    });
  }
}
