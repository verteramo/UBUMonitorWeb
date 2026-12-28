/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, signal } from '@angular/core';
import { SnapshotService } from '@core/services/snapshot.service';
import { signalStore, withMethods, withProps } from '@ngrx/signals';
import { useDialog } from '@shared/composables/dialog';
import { useSnack } from '@shared/composables/snack';
import { finalize, Observable, of } from 'rxjs';
import { DatasetStore } from './dataset.store';
import { SessionStore } from './session.store';

/**
 * Signal store managing persisted course snapshots and the currently active snapshot source.
 */
export const SnapshotStore = signalStore(
  { providedIn: 'root' },

  withProps(() => ({
    snapshotService: inject(SnapshotService),
    session: inject(SessionStore),
    dataset: inject(DatasetStore),
    dialog: useDialog(),
    snack: useSnack(),
    activeSnapshot: signal<string | null>(null),
    isSaving: signal(false),
  })),

  withMethods(({ snapshotService, session, dataset, dialog, snack, activeSnapshot, isSaving }) => {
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
       * Switches between live Moodle data (`null`) and a persisted snapshot.
       *
       * When a snapshot is selected and that specific snapshot was encrypted with a passphrase,
       * the user is prompted before requesting it from the server. When `null` is selected,
       * `DatasetStore` evicts the cache and refreshes from Moodle.
       *
       * @param name Snapshot name to activate, or `null` to return to live data.
       */
      select(name: string | null): void {
        if (name === activeSnapshot()) {
          return;
        }

        const course = session.currentCourse();
        if (!course) {
          return;
        }

        if (name === null) {
          activeSnapshot.set(null);
          dataset.refresh();
          return;
        }

        const snapshot = course.snapshots.find((s) => s.name === name);
        const needsPassphrase = snapshot?.requiresPassphrase ?? false;

        resolvePassphrase(needsPassphrase).subscribe((passphrase) => {
          if (passphrase === null) {
            return;
          }

          activeSnapshot.set(name);
          snapshotService.loadSnapshot(course.id, name, passphrase).subscribe({
            next: () => {
              dataset.data.reload();
              snack($localize`:@@core.snapshotLoaded:Snapshot "${name}" loaded`, undefined, {
                duration: 3000,
              });
            },
            error: (err) => {
              console.error('Failed to load snapshot', err);
              activeSnapshot.set(null);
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
            if (activeSnapshot() === oldName) {
              activeSnapshot.set(snapshot.name);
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
       * Deletes a persisted snapshot from the server and falls back to live data if it was active.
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
            if (activeSnapshot() === name) {
              activeSnapshot.set(null);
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
);
