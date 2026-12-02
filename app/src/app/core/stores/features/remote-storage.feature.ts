/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DestroyRef, inject, Injector, runInInjectionContext } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';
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
           * Watches store mutations and persists changes to Web Storage and remote backend.
           *
           * @param initialSerialized Serialized snapshot of the hydrated state to avoid redundant initial saves.
           */
          function watch(initialSerialized: string | null): void {
            let isInitialRun = true;
            let lastSerialized = initialSerialized;

            runInInjectionContext(injector, () => {
              watchState(store, (state) => {
                const typedState = { ...config.initialState, ...state } as T;
                const serialized = JSON.stringify(typedState);

                if (isInitialRun) {
                  isInitialRun = false;
                  if (lastSerialized === null) {
                    lastSerialized = serialized;
                  }
                  return;
                }

                if (serialized === lastSerialized) {
                  return;
                }

                lastSerialized = serialized;
                config.storage.setItem(config.key, serialized);
                config.save(typedState);
              });
            });
          }

          const cached = config.storage.getItem(config.key);

          if (cached !== null) {
            const hydrated = { ...config.initialState, ...JSON.parse(cached) } as T;
            const serialized = JSON.stringify(hydrated);
            patchState(store, hydrated);
            watch(serialized);
          } else {
            config
              .load()
              .pipe(take(1), takeUntilDestroyed(destroyRef))
              .subscribe({
                next(remoteState): void {
                  const hydrated = { ...config.initialState, ...remoteState } as T;
                  const serialized = JSON.stringify(hydrated);
                  config.storage.setItem(config.key, serialized);
                  patchState(store, hydrated);
                  watch(serialized);
                },
                error(e): void {
                  console.error(`Failed to load remote state for key "${config.key}":`, e);
                  watch(null);
                },
              });
          }
        },
      };
    }),
  );
}
