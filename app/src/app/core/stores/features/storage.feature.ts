/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';

/**
 * SignalStore feature persisting entire store state in Web Storage and hydrating it on initialization.
 *
 * @param storage Target Web Storage instance (`sessionStorage`, `localStorage`, etc.).
 * @param key Storage key identifier.
 * @returns Signal store feature managing state hydration and persistence.
 */
export function withStorage(storage: Storage, key: string) {
  return signalStoreFeature(
    withHooks((store) => ({
      onInit(): void {
        const item = storage.getItem(key);

        if (item) {
          try {
            patchState(store, JSON.parse(item));
          } catch (e) {
            console.error(`ERROR: Can not parse storage key: '${key}'`, item, e);
          }
        }

        // Persist every subsequent state change (including initial state) into storage.
        watchState(store, (state) => {
          storage.setItem(key, JSON.stringify(state));
        });
      },
    })),
  );
}
