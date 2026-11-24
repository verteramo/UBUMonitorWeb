/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';

/**
 * Configuration options for {@link withStorage}.
 */
export type StorageOptions = {
  /**
   * Removes the storage entry when the owning store is destroyed (e.g., component-scoped stores).
   *
   * @default false
   */
  clearOnDestroy?: boolean;
};

/** Tracks the active store instance owning each key per Storage object. */
const activeKeyOwners = new WeakMap<Storage, Map<string, symbol>>();

function setActiveOwner(storage: Storage, key: string, owner: symbol): void {
  let owners = activeKeyOwners.get(storage);
  if (!owners) {
    owners = new Map<string, symbol>();
    activeKeyOwners.set(storage, owners);
  }
  owners.set(key, owner);
}

function isActiveOwner(storage: Storage, key: string, owner: symbol): boolean {
  return activeKeyOwners.get(storage)?.get(key) === owner;
}

function releaseOwner(storage: Storage, key: string, owner: symbol): void {
  const owners = activeKeyOwners.get(storage);
  if (owners?.get(key) === owner) {
    owners.delete(key);
    storage.removeItem(key);
  }
}

/**
 * SignalStore feature persisting entire store state in Web Storage and hydrating it on initialization.
 *
 * @param storage Target Web Storage instance (`sessionStorage`, `localStorage`, etc.).
 * @param key Storage key identifier.
 * @param options Optional persistence lifecycle settings.
 * @returns Signal store feature managing state hydration and persistence.
 */
export function withStorage(storage: Storage, key: string, options?: StorageOptions) {
  return signalStoreFeature(
    withHooks((store) => {
      const instanceToken = Symbol(key);
      let isDestroyed = false;

      return {
        onInit(): void {
          setActiveOwner(storage, key, instanceToken);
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
            if (!isDestroyed && isActiveOwner(storage, key, instanceToken)) {
              storage.setItem(key, JSON.stringify(state));
            }
          });
        },

        onDestroy(): void {
          isDestroyed = true;
          if (options?.clearOnDestroy) {
            releaseOwner(storage, key, instanceToken);
          }
        },
      };
    }),
  );
}
