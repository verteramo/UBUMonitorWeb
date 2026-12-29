/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { SnapshotStore } from '@core/stores/snapshot.store';
import { useDialog } from '@shared/composables/dialog';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';
import {
  SnapshotDialogComponent,
  SnapshotDialogData,
  SnapshotDialogResult,
} from './snapshot-dialog.component';

/**
 * Selector menu for switching between online Moodle data and persisted course snapshots,
 * including saving, inline renaming, and deleting snapshots.
 */
@Component({
  selector: 'app-snapshot-selector',
  imports: [
    SecondsPipe,
    MatButtonModule,
    MatDialogModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      position: relative;
      --app-online-color-chrome: #4caf50;
    }

    .snapshot-trigger {
      position: relative;
      min-width: 168px;
      max-width: 210px;
      height: 34px;
      padding: 0 10px 0 12px;
      justify-content: flex-start;
      border-radius: var(--mat-button-text-container-shape, var(--app-radius, 6px));
      /* Contraste seguro en todas las paletas (azure, cyan, violet, orange, rose y dark) */
      border: 1px solid color-mix(in srgb, var(--mat-sys-on-primary-container) 34%, transparent);
      background-color: color-mix(
        in srgb,
        var(--mat-sys-on-primary-container) 9%,
        var(--mat-sys-primary-container)
      );
      color: var(--mat-sys-on-primary-container);
      transition:
        background-color 150ms ease,
        border-color 150ms ease;

      &:hover:not(:disabled) {
        border-color: color-mix(in srgb, var(--mat-sys-on-primary-container) 62%, transparent);
        background-color: color-mix(
          in srgb,
          var(--mat-sys-on-primary-container) 15%,
          var(--mat-sys-primary-container)
        );
      }

      /* Remarca aún más el selector cuando se está viendo un snapshot */
      &.is-snapshot-active {
        border-color: var(--mat-sys-on-primary-container);
        background-color: color-mix(
          in srgb,
          var(--mat-sys-on-primary-container) 16%,
          var(--mat-sys-primary-container)
        );
      }

      ::ng-deep .mdc-button__label {
        display: inline-flex;
        align-items: center;
        flex: 1 1 auto;
        min-width: 0;
        text-align: left;
      }

      .trigger-label {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      mat-icon {
        margin: 0 !important;
        font-size: 18px;
        width: 18px;
        height: 18px;
        line-height: 18px;
        flex-shrink: 0;
      }

      .leading-icon {
        margin-right: 6px !important;
      }

      .online-dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background-color: var(--app-online-color-chrome);
        margin-right: 7px;
        flex-shrink: 0;
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--app-online-color-chrome) 28%, transparent);
      }

      .dropdown-icon {
        margin-left: 4px !important;
        margin-right: -2px !important;
      }

      .is-loading {
        opacity: 0;
      }
    }

    /* Anclado al :host (fuera del button) para clavarlo en la esquina superior derecha real */
    .snapshot-count-badge {
      position: absolute;
      top: -6px;
      right: -6px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background-color: var(--mat-sys-on-primary-container);
      color: var(--mat-sys-primary-container);
      font-size: 10px;
      font-weight: 700;
      line-height: 1;
      border: 1.5px solid var(--mat-sys-primary-container);
      pointer-events: none;
      z-index: 2;
    }

    .menu-subheader {
      display: flex;
      align-items: center;
      padding: 6px 14px 4px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);
      user-select: none;
    }

    .source-option-content {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      min-width: 0;

      .source-option-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .source-option-meta {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-width: 0;
        line-height: 1.25;
      }

      .source-option-date {
        font-size: 11px;
        color: var(--mat-sys-on-surface-variant);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .snapshot-inline-input {
        width: 100%;
        box-sizing: border-box;
        font: inherit;
        line-height: 1.3;
        padding: 2px 4px;
        margin-bottom: 2px;
        border: none;
        border-bottom: 2px solid var(--mat-sys-primary);
        border-radius: 3px 3px 0 0;
        background-color: var(--mat-sys-surface-container-high);
        color: var(--mat-sys-on-surface);
        outline: none;
        transition:
          border-color 150ms ease,
          background-color 150ms ease;

        &::selection {
          background-color: var(--mat-sys-primary-container);
          color: var(--mat-sys-on-primary-container);
        }
      }

      .source-check-icon {
        margin: 0 0 0 auto;
        font-size: 18px;
        width: 18px;
        height: 18px;
        line-height: 18px;
        color: var(--mat-sys-primary);
        flex-shrink: 0;
      }
    }

    .snapshot-menu-row {
      display: flex;
      align-items: center;
      width: 100%;
      min-width: 0;
      padding-right: 4px;

      .snapshot-select-item {
        flex: 1 1 auto;
        min-width: 0;
        padding-top: 6px;
        padding-bottom: 6px;
        min-height: 44px;
      }

      .snapshot-action-btn {
        width: 28px;
        height: 28px;
        padding: 0;
        flex-shrink: 0;
        color: var(--mat-sys-on-surface-variant);

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          line-height: 18px;
          margin: 0;
        }

        .filled-icon {
          font-variation-settings: 'FILL' 1;
        }

        ::ng-deep .mat-mdc-button-touch-target {
          width: 28px;
          height: 28px;
        }
      }

      .confirm-snapshot-btn:hover {
        color: #388e3c;
      }

      .rename-snapshot-btn:hover {
        color: #1976d2;
      }

      .cancel-snapshot-btn:hover,
      .delete-snapshot-btn:hover {
        color: var(--mat-sys-error);
      }
    }

    :host-context(.dark),
    :host-context([data-theme='dark']) {
      .snapshot-menu-row {
        .confirm-snapshot-btn:hover {
          color: #81c784;
        }

        .rename-snapshot-btn:hover {
          color: #64b5f6;
        }
      }
    }
  `,
  template: `
    <button
      matButton
      type="button"
      class="snapshot-trigger"
      [class.is-snapshot-active]="snapshotStore.activeSnapshot() !== null"
      [disabled]="snapshotStore.isSaving()"
      [matMenuTriggerFor]="snapshotMenu"
    >
      @if (snapshotStore.activeSnapshot()) {
        <mat-icon
          class="leading-icon"
          [class.is-loading]="snapshotStore.isSaving()"
          aria-hidden="true"
        >
          history
        </mat-icon>
      } @else {
        <span
          class="online-dot"
          [class.is-loading]="snapshotStore.isSaving()"
          aria-hidden="true"
        ></span>
      }
      <span class="trigger-label" [class.is-loading]="snapshotStore.isSaving()">
        {{ snapshotStore.activeSnapshot() ?? onlineLabel }}
      </span>
      <mat-icon
        iconPositionEnd
        class="dropdown-icon"
        [class.is-loading]="snapshotStore.isSaving()"
        aria-hidden="true"
      >
        arrow_drop_down
      </mat-icon>
      @if (snapshotStore.isSaving()) {
        <mat-progress-spinner class="btn-spinner" diameter="16" mode="indeterminate" />
      }
    </button>
    @if (course().snapshots.length > 0 && !snapshotStore.isSaving()) {
      <span
        class="snapshot-count-badge"
        [attr.aria-label]="course().snapshots.length + ' snapshots'"
      >
        {{ course().snapshots.length }}
      </span>
    }

    <mat-menu
      #snapshotMenu="matMenu"
      class="app-window-menu snapshot-menu-panel"
      xPosition="before"
      [overlapTrigger]="false"
      (closed)="onCancelRename()"
    >
      <div class="menu-header" i18n="@@shared.source">Source</div>
      <mat-divider />

      <button mat-menu-item (click)="snapshotStore.select(null)">
        <span
          style="display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; margin-right: 8px; flex-shrink: 0;"
          aria-hidden="true"
        >
          <span
            style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: #4caf50; box-shadow: 0 0 0 2px rgb(76 175 80 / 0.28);"
          ></span>
        </span>
        <span class="source-option-content">
          <span class="source-option-text" i18n="@@common.onlineMoodle">Online (Moodle)</span>
          @if (snapshotStore.activeSnapshot() === null) {
            <mat-icon class="source-check-icon" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      @if (course().snapshots.length > 0) {
        <mat-divider />
        <div class="menu-subheader" i18n="@@shared.snapshots">Snapshots</div>
        @for (snapshot of course().snapshots; track snapshot.name) {
          <div class="snapshot-menu-row">
            <button
              mat-menu-item
              class="snapshot-select-item"
              [matTooltip]="editingSnapshot() === snapshot.name ? '' : snapshot.name"
              matTooltipPosition="before"
              (click)="
                editingSnapshot() === snapshot.name
                  ? $event.stopPropagation()
                  : snapshotStore.select(snapshot.name)
              "
            >
              <mat-icon aria-hidden="true">
                {{ snapshot.requiresPassphrase ? 'lock' : 'history' }}
              </mat-icon>
              <span class="source-option-content">
                <span class="source-option-meta">
                  @if (editingSnapshot() === snapshot.name) {
                    <input
                      type="text"
                      class="snapshot-inline-input"
                      [value]="editingName()"
                      (input)="editingName.set($any($event.target).value)"
                      (click)="$event.stopPropagation()"
                      (keydown)="$event.stopPropagation()"
                      (keydown.enter)="onCommitRename(snapshot.name, $event)"
                      (keydown.escape)="onCancelRename($event)"
                      (blur)="onCommitRename(snapshot.name)"
                    />
                  } @else {
                    <span class="source-option-text">{{ snapshot.name }}</span>
                  }
                  <span class="source-option-date">
                    {{ snapshot.timestamp | seconds }}
                  </span>
                </span>
                @if (
                  snapshotStore.activeSnapshot() === snapshot.name &&
                  editingSnapshot() !== snapshot.name
                ) {
                  <mat-icon class="source-check-icon" aria-hidden="true">check</mat-icon>
                }
              </span>
            </button>

            @if (editingSnapshot() === snapshot.name) {
              <button
                matIconButton
                type="button"
                class="snapshot-action-btn confirm-snapshot-btn"
                i18n-aria-label="@@shared.saveName"
                aria-label="Save name"
                (mousedown)="$event.preventDefault()"
                (click)="onCommitRename(snapshot.name, $event)"
              >
                <mat-icon class="filled-icon" aria-hidden="true">check_circle</mat-icon>
              </button>
              <button
                matIconButton
                type="button"
                class="snapshot-action-btn cancel-snapshot-btn"
                i18n-aria-label="@@common.cancel"
                aria-label="Cancel"
                (mousedown)="$event.preventDefault()"
                (click)="onCancelRename($event)"
              >
                <mat-icon class="filled-icon" aria-hidden="true">cancel</mat-icon>
              </button>
            } @else {
              <button
                matIconButton
                type="button"
                class="snapshot-action-btn rename-snapshot-btn"
                i18n-aria-label="@@shared.renameSnapshot"
                aria-label="Rename snapshot"
                (click)="onStartRename(snapshot.name, $event)"
              >
                <mat-icon class="filled-icon" aria-hidden="true">edit</mat-icon>
              </button>
              <button
                matIconButton
                type="button"
                class="snapshot-action-btn delete-snapshot-btn"
                i18n-aria-label="@@common.deleteSnapshot"
                aria-label="Delete snapshot"
                (click)="onDeleteSnapshot(snapshot.name, $event)"
              >
                <mat-icon class="filled-icon" aria-hidden="true">delete</mat-icon>
              </button>
            }
          </div>
        }
      }

      <mat-divider />

      <button mat-menu-item [disabled]="snapshotStore.isSaving()" (click)="onSave()">
        <mat-icon aria-hidden="true">save</mat-icon>
        <span i18n="@@shared.saveCurrentState">Save current state</span>
      </button>
    </mat-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SnapshotSelectorComponent {
  private readonly dialog = useDialog();
  protected readonly snapshotStore = inject(SnapshotStore);

  /** Selected course containing available snapshots. */
  readonly course = input.required<Course>();

  /** Whether a passphrase is required to encrypt/decrypt snapshots. */
  readonly requiresPassphrase = input(false);

  /** Name of the snapshot currently being renamed inline, or `null`. */
  protected readonly editingSnapshot = signal<string | null>(null);

  /** Draft text for the inline snapshot rename input. */
  protected readonly editingName = signal('');

  protected readonly onlineLabel = $localize`:@@common.onlineMoodle:Online (Moodle)`;

  /** Opens the snapshot saving modal and delegates persistence to {@link SnapshotStore}. */
  protected onSave(): void {
    if (this.snapshotStore.isSaving()) {
      return;
    }

    const existingNames = this.course().snapshots.map((s) => s.name);
    this.dialog
      .open<SnapshotDialogComponent, SnapshotDialogData, SnapshotDialogResult>(
        SnapshotDialogComponent,
        {
          data: {
            defaultName: this.buildDefaultSnapshotLabel(existingNames),
            requiresPassphrase: this.requiresPassphrase(),
          },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.snapshotStore.save(result.name, result.passphrase);
        }
      });
  }

  /** Starts inline editing for the given snapshot name and focuses the input. */
  protected onStartRename(name: string, event: Event): void {
    event.stopPropagation();
    this.editingSnapshot.set(name);
    this.editingName.set(name);
    setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>('.snapshot-inline-input');
      input?.focus();
      input?.select();
    });
  }

  /** Cancels inline editing without saving. */
  protected onCancelRename(event?: Event): void {
    event?.stopPropagation();
    this.editingSnapshot.set(null);
  }

  /** Commits the inline rename via {@link SnapshotStore} if the name changed and is non-empty. */
  protected onCommitRename(oldName: string, event?: Event): void {
    event?.stopPropagation();
    if (this.editingSnapshot() !== oldName) {
      return;
    }

    const newName = this.editingName().trim();
    this.editingSnapshot.set(null);

    if (newName && newName !== oldName) {
      this.snapshotStore.rename(oldName, newName);
    }
  }

  /** Prompts for confirmation and delegates deletion to {@link SnapshotStore}. */
  protected onDeleteSnapshot(name: string, event: Event): void {
    event.stopPropagation();

    this.dialog
      .confirm({
        title: $localize`:@@common.deleteSnapshot:Delete snapshot`,
        message: $localize`:@@shared.areYouSureYou:Are you sure you want to delete snapshot "${name}"?`,
        confirmLabel: $localize`:@@shared.delete:Delete`,
        confirmIcon: 'delete',
        destructive: true,
      })
      .subscribe((confirmed) => {
        if (confirmed) {
          this.snapshotStore.delete(name);
        }
      });
  }

  /** Generates the next available sequential default snapshot label (`Snapshot-1`, `Snapshot-2`, ...). */
  private buildDefaultSnapshotLabel(existingNames: readonly string[]): string {
    const used = new Set(existingNames.map((n) => n.trim().toLowerCase()));
    let index = 1;
    while (used.has(`snapshot-${index}`)) {
      index++;
    }
    return `Snapshot-${index}`;
  }
}
