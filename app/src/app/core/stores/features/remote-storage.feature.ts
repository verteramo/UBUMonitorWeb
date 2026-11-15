/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DestroyRef, inject, Injector, runInInjectionContext } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  getState,
  patchState,
  signalStoreFeature,
  watchState,
  withHooks,
  withState,
} from '@ngrx/signals';
import { Observable, take } from 'rxjs';

/**
 * Configuration options for synchronizing a SignalStore with Web Storage and a remote source.
 *
 * @template T Type of the store state.
 */
export type RemoteStorageConfig<T extends object> = {
  /** Target Web Storage instance (`sessionStorage`, `localStorage`, etc.). */
  storage: Storage;
  /** Storage key identifier. */
  key: string;
  /** Default state used before remote or cached data is resolved. */
  initialState: T;
  /** Closure that fetches the initial state when absent from storage. */
  load: () => Observable<T>;
  /** Closure that persists state mutations to the remote backend. */
  save: (state: T) => void;
};

/**
 * SignalStore feature that caches remote state in Web Storage and syncs subsequent mutations back.
 *
 * @template T Type of the store state.
 * @param config Remote storage synchronization configuration.
 */
export function withRemoteStorage<T extends object>(config: RemoteStorageConfig<T>) {
  return signalStoreFeature(
    withState(config.initialState),
    withHooks((store) => {
      const destroyRef = inject(DestroyRef);
      const injector = inject(Injector);

      return {
        onInit(): void {
          function watch(persistInitial = true): void {
            const snapshot = getState(store);

            runInInjectionContext(injector, () => {
              watchState(store, (state) => {
                if (persistInitial || state !== snapshot) {
                  config.storage.setItem(config.key, JSON.stringify(state));
                }

                if (state !== snapshot) {
                  config.save(state);
                }
              });
            });
          }

          const cached = config.storage.getItem(config.key);

          if (cached !== null) {
            patchState(store, { ...config.initialState, ...JSON.parse(cached) });
            watch();
          } else {
            config
              .load()
              .pipe(take(1), takeUntilDestroyed(destroyRef))
              .subscribe({
                next(remoteState): void {
                  patchState(store, { ...config.initialState, ...remoteState });
                  watch();
                },
                error(e): void {
                  console.error(`Failed to load remote state for key "${config.key}":`, e);
                  watch(false);
                },
              });
          }
        },
      };
    }),
  );
}
