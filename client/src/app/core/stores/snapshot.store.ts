/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { effect, inject, signal } from '@angular/core';
import { SnapshotService } from '@core/services/snapshot.service';
import {
  patchState,
  signalStore,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { useDialog } from '@shared/composables/dialog';
import { useSnack } from '@shared/composables/snack';
import { finalize, Observable, of } from 'rxjs';
import { DatasetStore } from './dataset.store';
import { withStorage } from './features/storage.feature';
import { SessionStore } from './session.store';

/**
 * Persisted state slice for {@link SnapshotStore}.
 */
type SnapshotState = {
  /** Name of the currently active snapshot, or `null` when viewing online Moodle data. */
  activeSnapshot: string | null;
};

const initialState: SnapshotState = {
  activeSnapshot: null,
};

/**
 * Signal store managing persisted course snapshots and the currently active snapshot source.
 */
export const SnapshotStore = signalStore(
  { providedIn: 'root' },

  withState<SnapshotState>(initialState),
  withStorage<SnapshotState>(sessionStorage, 'snapshots', {
    pick: ['activeSnapshot'],
  }),

  withProps(() => ({
    snapshotService: inject(SnapshotService),
    session: inject(SessionStore),
    dataset: inject(DatasetStore),
    dialog: useDialog(),
    snack: useSnack(),
    isSaving: signal(false),
  })),

  withMethods((store) => {
    const { snapshotService, session, dataset, dialog, snack, isSaving } = store;

    /**
     * Prompts the user for a snapshot passphrase when required.
     *
     * @param required Whether a passphrase must be collected from the user.
     * @returns Observable emitting the entered passphrase, `undefined` if no passphrase is required,
     *          or `null` if the user cancels the dialog.
     */
    const resolvePassphrase = (required: boolean): Observable<string | undefined | null> => {
      if (!required) {
        return of(undefined);
      }

      return dialog.prompt({
        title: $localize`:@@core.passphraseRequired:Passphrase required`,
        label: $localize`:@@core.passphrase:Passphrase`,
        icon: 'lock',
        confirmLabel: $localize`:@@common.confirm:Confirm`,
        confirmIcon: 'check',
      });
    };

    return {
      /**
       * Switches between online Moodle data (`null`) and a persisted snapshot.
       *
       * When a snapshot is selected and that specific snapshot was encrypted with a passphrase,
       * the user is prompted before requesting it from the server. When `null` is selected,
       * `DatasetStore` evicts the cache and refreshes from Moodle.
       *
       * @param name Snapshot name to activate, or `null` to return to online data.
       */
      select(name: string | null): void {
        if (name === store.activeSnapshot()) {
          return;
        }

        const course = session.currentCourse();
        if (!course) {
          return;
        }

        if (name === null) {
          patchState(store, { activeSnapshot: null });
          dataset.refresh();
          return;
        }

        const snapshot = course.snapshots.find((s) => s.name === name);
        const needsPassphrase = snapshot?.requiresPassphrase ?? false;

        resolvePassphrase(needsPassphrase).subscribe((passphrase) => {
          if (passphrase === null) {
            return;
          }

          snapshotService.loadSnapshot(course.id, name, passphrase).subscribe({
            next: (snapshotDataset) => {
              patchState(store, { activeSnapshot: name });
              dataset.data.set(snapshotDataset);
              snack($localize`:@@core.snapshotLoaded:Snapshot "${name}" loaded`, undefined, {
                duration: 3000,
              });
            },
            error: (err) => {
              console.error('Failed to load snapshot', err);
              snack(
                $localize`:@@core.failedToLoadSnapshot:Failed to load snapshot`,
                $localize`:@@common.close:Close`,
              );
            },
          });
        });
      },

      /**
       * Persists the current dataset state on the server and registers it in {@link SessionStore}.
       *
       * If the active user session requires a passphrase and none was provided, the user is
       * prompted before sending the save request.
       *
       * @param name Name to assign to the newly persisted snapshot.
       * @param passphrase Optional passphrase already collected by the caller.
       */
      save(name: string, passphrase?: string): void {
        const course = session.currentCourse();
        if (!course || isSaving()) {
          return;
        }

        const passphrase$ =
          passphrase !== undefined
            ? of(passphrase)
            : resolvePassphrase(session.user()?.requiresPassphrase ?? false);

        passphrase$.subscribe((resolvedPassphrase) => {
          if (resolvedPassphrase === null) {
            return;
          }

          isSaving.set(true);
          snapshotService
            .saveSnapshot(course.id, name, resolvedPassphrase)
            .pipe(finalize(() => isSaving.set(false)))
            .subscribe({
              next: (snapshot) => {
                session.addSnapshot(snapshot);
                snack(
                  $localize`:@@core.snapshotSaved:Snapshot "${snapshot.name}" saved`,
                  undefined,
                  { duration: 3000 },
                );
              },
              error: (err) => {
                console.error('Failed to save snapshot', err);
                snack(
                  $localize`:@@core.failedToSaveSnapshot:Failed to save snapshot`,
                  $localize`:@@common.close:Close`,
                );
              },
            });
        });
      },

      /**
       * Renames a persisted snapshot on the server and updates {@link SessionStore} and `activeSnapshot`.
       *
       * @param oldName Current name of the snapshot.
       * @param newName New name to assign to the snapshot.
       */
      rename(oldName: string, newName: string): void {
        const course = session.currentCourse();
        if (!course || !newName || newName === oldName) {
          return;
        }

        snapshotService.renameSnapshot(course.id, oldName, newName).subscribe({
          next: (snapshot) => {
            session.removeSnapshot(oldName);
            session.addSnapshot(snapshot);
            if (store.activeSnapshot() === oldName) {
              patchState(store, { activeSnapshot: snapshot.name });
            }
            snack(
              $localize`:@@core.snapshotRenamedTo:Snapshot renamed to "${snapshot.name}"`,
              undefined,
              { duration: 3000 },
            );
          },
          error: (err) => {
            console.error('Failed to rename snapshot', err);
            snack(
              $localize`:@@core.failedToRenameSnapshot:Failed to rename snapshot`,
              $localize`:@@common.close:Close`,
            );
          },
        });
      },

      /**
       * Deletes a persisted snapshot from the server and falls back to online data if it was active.
       *
       * @param name Name of the snapshot to remove.
       */
      delete(name: string): void {
        const course = session.currentCourse();
        if (!course) {
          return;
        }

        snapshotService.deleteSnapshot(course.id, name).subscribe({
          next: () => {
            session.removeSnapshot(name);
            if (store.activeSnapshot() === name) {
              patchState(store, { activeSnapshot: null });
              dataset.refresh();
            }
            snack($localize`:@@core.snapshotDeleted:Snapshot "${name}" deleted`, undefined, {
              duration: 3000,
            });
          },
          error: (err) => {
            console.error('Failed to delete snapshot', err);
            snack(
              $localize`:@@core.failedToDeleteSnapshot:Failed to delete snapshot`,
              $localize`:@@common.close:Close`,
            );
          },
        });
      },
    };
  }),

  withHooks((store) => ({
    onInit(): void {
      let hydratedCourseId: number | null = null;

      effect(() => {
        const course = store.session.currentCourse();
        const activeName = store.activeSnapshot();

        if (!course || !activeName || hydratedCourseId === course.id) {
          return;
        }

        hydratedCourseId = course.id;

        const snapshot = course.snapshots.find((s) => s.name === activeName);
        if (!snapshot || snapshot.requiresPassphrase) {
          patchState(store, { activeSnapshot: null });
          return;
        }

        store.snapshotService.loadSnapshot(course.id, activeName).subscribe({
          next: (snapshotDataset) => {
            store.dataset.data.set(snapshotDataset);
          },
          error: (err) => {
            console.error('Failed to restore active snapshot', err);
            patchState(store, { activeSnapshot: null });
          },
        });
      });
    },
  })),
);
