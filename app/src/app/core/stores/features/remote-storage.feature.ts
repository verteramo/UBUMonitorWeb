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
 * Store feature caching remote state in Web Storage and synchronizing subsequent mutations back.
 *
 * @template T Type of store state.
 * @param config Remote storage synchronization configuration.
 * @returns Signal store feature managing remote state hydration and persistence.
 */
export function withRemoteStorage<T extends object>(config: {
  initialState: T;
  storage: Storage;
  key: string;
  load: () => Observable<T>;
  save: (state: T) => void;
}) {
  return signalStoreFeature(
    withHooks((store) => {
      const destroyRef = inject(DestroyRef);
      const injector = inject(Injector);

      return {
        onInit(): void {
          /**
           * Watches store mutations and persists changes to local storage and remote backend.
           *
           * @param persistInitial Whether to write the initial hydrated snapshot to local storage.
           */
          function watch(persistInitial = true): void {
            const snapshot = getState(store);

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
