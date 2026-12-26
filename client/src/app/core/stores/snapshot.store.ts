/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, signal } from '@angular/core';
import { CourseService } from '@core/services/course.service';
import { signalStore, withMethods, withProps } from '@ngrx/signals';
import { useSnack } from '@shared/composables/snack';
import { finalize } from 'rxjs';
import { DatasetStore } from './dataset.store';
import { SessionStore } from './session.store';

/**
 * Signal store managing persisted course snapshots and the currently active snapshot source.
 */
export const SnapshotStore = signalStore(
  { providedIn: 'root' },

  withProps(() => ({
    courseService: inject(CourseService),
    session: inject(SessionStore),
    dataset: inject(DatasetStore),
    snack: useSnack(),
    activeSnapshot: signal<string | null>(null),
    isSaving: signal(false),
  })),

  withMethods(({ courseService, session, dataset, snack, activeSnapshot, isSaving }) => ({
    /**
     * Switches between live Moodle data (`null`) and a persisted snapshot.
     */
    select(name: string | null): void {
      if (name === activeSnapshot()) {
        return;
      }

      const course = session.currentCourse();
      if (!course) {
        return;
      }

      activeSnapshot.set(name);

      if (name === null) {
        dataset.refresh();
        return;
      }

      courseService.loadSnapshot(course.id, name).subscribe({
        next: () => {
          snack($localize`Snapshot "${name}" loaded`, undefined, { duration: 3000 });
        },
        error: (err) => {
          console.error('Failed to load snapshot', err);
          activeSnapshot.set(null);
          snack($localize`Failed to load snapshot`, $localize`Close`);
        },
      });
    },

    /**
     * Persists the current dataset state on the server and registers it in {@link SessionStore}.
     */
    save(name: string): void {
      const course = session.currentCourse();
      if (!course || isSaving()) {
        return;
      }

      isSaving.set(true);
      courseService
        .saveSnapshot(course.id, name)
        .pipe(finalize(() => isSaving.set(false)))
        .subscribe({
          next: (snapshot) => {
            session.addSnapshot(snapshot);
            snack($localize`Snapshot "${snapshot.name}" saved`, undefined, { duration: 3000 });
          },
          error: (err) => {
            console.error('Failed to save snapshot', err);
            snack($localize`Failed to save snapshot`, $localize`Close`);
          },
        });
    },

    /**
     * Renames a persisted snapshot on the server and updates {@link SessionStore} and `activeSnapshot`.
     */
    rename(oldName: string, newName: string): void {
      const course = session.currentCourse();
      if (!course || !newName || newName === oldName) {
        return;
      }

      courseService.renameSnapshot(course.id, oldName, newName).subscribe({
        next: (snapshot) => {
          session.removeSnapshot(oldName);
          session.addSnapshot(snapshot);
          if (activeSnapshot() === oldName) {
            activeSnapshot.set(snapshot.name);
          }
          snack($localize`Snapshot renamed to "${snapshot.name}"`, undefined, { duration: 3000 });
        },
        error: (err) => {
          console.error('Failed to rename snapshot', err);
          snack($localize`Failed to rename snapshot`, $localize`Close`);
        },
      });
    },

    /**
     * Deletes a persisted snapshot from the server and falls back to live data if it was active.
     */
    delete(name: string): void {
      const course = session.currentCourse();
      if (!course) {
        return;
      }

      courseService.deleteSnapshot(course.id, name).subscribe({
        next: () => {
          session.removeSnapshot(name);
          if (activeSnapshot() === name) {
            activeSnapshot.set(null);
            dataset.refresh();
          }
          snack($localize`Snapshot "${name}" deleted`, undefined, { duration: 3000 });
        },
        error: (err) => {
          console.error('Failed to delete snapshot', err);
          snack($localize`Failed to delete snapshot`, $localize`Close`);
        },
      });
    },
  })),
);
