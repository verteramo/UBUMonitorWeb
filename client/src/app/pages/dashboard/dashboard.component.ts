/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { CourseService } from '@core/services/course.service';
import { ShortcutsService } from '@core/services/shortcuts.service';
import { DatasetStore } from '@core/stores/dataset.store';
import { SessionStore } from '@core/stores/session.store';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog.component';
import { InputDialogComponent, InputDialogData } from '@shared/components/input-dialog.component';
import { finalize } from 'rxjs';
import { DashboardStore } from './dashboard.store';
import { VisualAnalysisComponent } from './main/visual-analysis/vis.component';
import { VisualAnalysisStore } from './main/visual-analysis/vis.store';
import { NavbarComponent } from './navbar.component';
import { SettingsDialogComponent } from './settings-dialog.component';
import { MetricsPanelComponent } from './sidenav/metrics/metrics-panel.component';
import { MetricsStore } from './sidenav/metrics/metrics.store';
import { MetricComponentsStore } from './sidenav/metrics/tabs/metric-components.component';
import { MetricEventsStore } from './sidenav/metrics/tabs/metric-events.component';
import { MetricModulesStore } from './sidenav/metrics/tabs/metric-modules.component';
import { MetricSectionsStore } from './sidenav/metrics/tabs/metric-sections.component';
import { ParticipantsPanelComponent } from './sidenav/participants/participants-panel.component';
import { ParticipantsStore } from './sidenav/participants/participants.store';
import { StatusbarComponent } from './statusbar.component';

/**
 * Main course dashboard component coordinating navigation, side panels, and analysis tabs.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    NavbarComponent,
    StatusbarComponent,
    MatSidenavModule,
    MatExpansionModule,
    MatTabsModule,
    ParticipantsPanelComponent,
    VisualAnalysisComponent,
    MetricsPanelComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  providers: [
    DashboardStore,
    ParticipantsStore,
    MetricComponentsStore,
    MetricEventsStore,
    MetricSectionsStore,
    MetricModulesStore,
    MetricsStore,
    VisualAnalysisStore,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  readonly store = inject(DashboardStore);
  readonly session = inject(SessionStore);
  readonly dataset = inject(DatasetStore);

  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly courseService = inject(CourseService);
  private readonly shortcutsService = inject(ShortcutsService);
  private readonly destroyRef = inject(DestroyRef);

  /** Whether a snapshot save request is currently in progress. */
  protected readonly isSaving = signal(false);

  /** Active snapshot name, or `null` when viewing live Moodle data. */
  protected readonly activeSnapshot = signal<string | null>(null);

  constructor() {
    const unregisterSidenav = this.shortcutsService.register('toggleSidenav', () => {
      this.onToggleSidebar();
    });

    const unregisterSettings = this.shortcutsService.register('openSettings', () => {
      this.onOpenSettings();
    });

    this.destroyRef.onDestroy(() => {
      unregisterSidenav();
      unregisterSettings();
    });
  }

  /** Handles global keyboard shortcuts dispatched inside the dashboard workspace. */
  protected onKeyDown(event: KeyboardEvent): void {
    this.shortcutsService.handleKeyDown(event);
  }

  /** Opens the dashboard settings modal. */
  protected onOpenSettings(): void {
    this.dialog.open(SettingsDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      height: '85vh',
      maxHeight: '85vh',
      panelClass: 'window-dialog',
    });
  }

  /**
   * Opens the snapshot naming modal, persists the current dataset state on the server,
   * and appends the new snapshot metadata to the active course in {@link SessionStore}.
   */
  protected onSave(): void {
    if (this.isSaving()) {
      return;
    }

    const course = this.session.currentCourse();
    if (!course) {
      return;
    }

    this.dialog
      .open<InputDialogComponent, InputDialogData, string | null>(InputDialogComponent, {
        width: '90vw',
        maxWidth: '420px',
        panelClass: 'window-dialog',
        data: {
          title: $localize`Save snapshot`,
          label: $localize`Snapshot name`,
          value: this.buildDefaultSnapshotLabel(course.snapshots.map((s) => s.name)),
          icon: 'save',
          confirmLabel: $localize`Save`,
          confirmIcon: 'save',
        },
      })
      .afterClosed()
      .subscribe((name) => {
        if (!name) {
          return;
        }

        this.isSaving.set(true);
        this.courseService
          .saveSnapshot(course.id, name)
          .pipe(finalize(() => this.isSaving.set(false)))
          .subscribe({
            next: (snapshot) => {
              this.session.addSnapshot(snapshot);
              this.snackBar.open($localize`Snapshot "${snapshot.name}" saved`, undefined, {
                duration: 3000,
              });
            },
            error: (err) => {
              console.error('Failed to save snapshot', err);
              this.snackBar.open($localize`Failed to save snapshot`, $localize`Close`, {
                duration: 5000,
              });
            },
          });
      });
  }

  /**
   * Switches between live Moodle data (`null`) and a persisted snapshot.
   *
   * @param name Snapshot name to load, or `null` to return to live Moodle data.
   */
  protected onSelectSnapshot(name: string | null): void {
    this.activeSnapshot.set(name);

    if (name === null) {
      this.dataset.refresh();
      return;
    }

    const course = this.session.currentCourse();
    if (!course) {
      return;
    }

    this.courseService.loadSnapshot(course.id, name).subscribe({
      next: () => {
        this.snackBar.open($localize`Snapshot "${name}" loaded`, undefined, {
          duration: 3000,
        });
      },
      error: (err) => {
        console.error('Failed to load snapshot', err);
        this.activeSnapshot.set(null);
        this.snackBar.open($localize`Failed to load snapshot`, $localize`Close`, {
          duration: 5000,
        });
      },
    });
  }

  /**
   * Opens the snapshot naming modal to rename an existing snapshot, updates it on the server,
   * and synchronizes {@link SessionStore} and the active snapshot signal if needed.
   *
   * @param oldName Current snapshot name.
   */
  protected onRenameSnapshot(oldName: string): void {
    const course = this.session.currentCourse();
    if (!course) {
      return;
    }

    this.dialog
      .open<InputDialogComponent, InputDialogData, string | null>(InputDialogComponent, {
        width: '90vw',
        maxWidth: '420px',
        panelClass: 'window-dialog',
        data: {
          title: $localize`Rename snapshot`,
          label: $localize`Snapshot name`,
          value: oldName,
          icon: 'edit',
          confirmLabel: $localize`Rename`,
          confirmIcon: 'edit',
        },
      })
      .afterClosed()
      .subscribe((newName) => {
        if (!newName || newName.trim() === oldName) {
          return;
        }

        const trimmed = newName.trim();
        this.courseService.renameSnapshot(course.id, oldName, trimmed).subscribe({
          next: (snapshot) => {
            this.session.removeSnapshot(oldName);
            this.session.addSnapshot(snapshot);
            if (this.activeSnapshot() === oldName) {
              this.activeSnapshot.set(snapshot.name);
            }
            this.snackBar.open($localize`Snapshot renamed to "${snapshot.name}"`, undefined, {
              duration: 3000,
            });
          },
          error: (err) => {
            console.error('Failed to rename snapshot', err);
            this.snackBar.open($localize`Failed to rename snapshot`, $localize`Close`, {
              duration: 5000,
            });
          },
        });
      });
  }

  /**
   * Prompts for confirmation, deletes a persisted snapshot from the server,
   * and removes it from {@link SessionStore}. If the deleted snapshot was active,
   * returns to live Moodle data.
   *
   * @param name Snapshot name to delete.
   */
  protected onDeleteSnapshot(name: string): void {
    const course = this.session.currentCourse();
    if (!course) {
      return;
    }

    this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        width: '90vw',
        maxWidth: '420px',
        panelClass: 'window-dialog',
        data: {
          title: $localize`Delete snapshot`,
          message: $localize`Are you sure you want to delete snapshot "${name}"?`,
          confirmLabel: $localize`Delete`,
          confirmIcon: 'delete',
          destructive: true,
        },
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.courseService.deleteSnapshot(course.id, name).subscribe({
          next: () => {
            this.session.removeSnapshot(name);
            if (this.activeSnapshot() === name) {
              this.activeSnapshot.set(null);
              this.dataset.refresh();
            }
            this.snackBar.open($localize`Snapshot "${name}" deleted`, undefined, {
              duration: 3000,
            });
          },
          error: (err) => {
            console.error('Failed to delete snapshot', err);
            this.snackBar.open($localize`Failed to delete snapshot`, $localize`Close`, {
              duration: 5000,
            });
          },
        });
      });
  }

  /** Clears the active course and navigates back to course selection. */
  protected onChangeCourse(): void {
    this.session.clearCourse();
  }

  /** Logs out the authenticated user and terminates the session. */
  protected onLogout(): void {
    this.session.logout();
  }

  /** Toggles the open state of the side navigation drawer. */
  protected onToggleSidebar(): void {
    this.store.setIsSidenavOpened(!this.store.isSidenavOpened());
  }

  /** Synchronizes the side navigation drawer open state with the store. */
  protected onSidenavOpenedChange(isOpened: boolean): void {
    this.store.setIsSidenavOpened(isOpened);
  }

  /**
   * Generates the next available sequential default snapshot label (`snapshot-1`, `snapshot-2`, ...).
   */
  private buildDefaultSnapshotLabel(existingNames: readonly string[]): string {
    const used = new Set(existingNames.map((n) => n.trim().toLowerCase()));
    let index = 1;
    while (used.has(`snapshot-${index}`)) {
      index++;
    }
    return `snapshot-${index}`;
  }
}
