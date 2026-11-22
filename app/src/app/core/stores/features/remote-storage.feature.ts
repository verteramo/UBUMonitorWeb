/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DestroyRef, inject, Injector, runInInjectionContext } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { getState, patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';
import { Observable, take } from 'rxjs';

/**
 * SignalStore feature caching remote state in Web Storage and syncing subsequent mutations back.
 *
 * Hydration flow on store initialization:
 * 1. Checks `config.storage` for cached entry under `config.key`.
 * 2. If cached entry exists, hydrates store immediately and starts state watcher.
 * 3. Otherwise, fetches remote state via `config.load()`, patches store, and starts watcher
 *    (falling back to non-persistent initial state watch if remote load fails).
 *
 * @template T Type of store state.
 * @param config Remote storage synchronization configuration.
 * @returns Signal store feature managing remote state hydration and persistence.
 */
export function withRemoteStorage<T extends object>(config: {
  /** Default state used before remote or cached data is resolved. */
  initialState: T;
  /** Target Web Storage instance (`sessionStorage`, `localStorage`, etc.). */
  storage: Storage;
  /** Storage key identifier. */
  key: string;
  /** Closure fetching initial state when absent from storage. */
  load: () => Observable<T>;
  /** Closure persisting state mutations to remote backend. */
  save: (state: T) => void;
}) {
  return signalStoreFeature(
    withHooks((store) => {
      const destroyRef = inject(DestroyRef);
      const injector = inject(Injector);

      return {
        onInit(): void {
          /**
           * Subscribes to store mutations inside captured injection context.
           * Compares emitted state reference against initial `snapshot` so remote `save`
           * is only triggered on actual subsequent mutations, not initial hydration.
           */
          function watch(persistInitial = true): void {
            const snapshot = getState(store);

            // Re-enter injection context because watch() may be invoked asynchronously
            // inside load() subscription callback.
            runInInjectionContext(injector, () => {
              watchState(store, (state) => {
                const typedState = { ...config.initialState, ...state } as T;

                if (persistInitial || state !== snapshot) {
                  config.storage.setItem(config.key, JSON.stringify(typedState));
                }

                if (state !== snapshot) {
                  config.save(typedState);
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
