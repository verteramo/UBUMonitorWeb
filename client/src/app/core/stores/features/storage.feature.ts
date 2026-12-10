/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';

/**
 * Persistence lifecycle options for {@link withStorage}.
 */
export type StorageOptions = {
  clearOnDestroy?: boolean;
};

/** Tracks the active store instance owning each key per `Storage` object. */
const activeKeyOwners = new WeakMap<Storage, Map<string, symbol>>();

/**
 * Registers the active store instance token as owner of {@link key} in {@link storage}.
 *
 * @param storage Target Web Storage instance.
 * @param key Storage key identifier.
 * @param owner Unique symbol identifying the owning store instance.
 */
function setActiveOwner(storage: Storage, key: string, owner: symbol): void {
  let owners = activeKeyOwners.get(storage);
  if (!owners) {
    owners = new Map<string, symbol>();
    activeKeyOwners.set(storage, owners);
  }
  owners.set(key, owner);
}

/**
 * Checks whether {@link owner} is the current active owner of {@link key} in {@link storage}.
 *
 * @param storage Target Web Storage instance.
 * @param key Storage key identifier.
 * @param owner Unique symbol identifying the store instance.
 * @returns `true` if {@link owner} currently owns {@link key}; otherwise `false`.
 */
function isActiveOwner(storage: Storage, key: string, owner: symbol): boolean {
  return activeKeyOwners.get(storage)?.get(key) === owner;
}

/**
 * Releases ownership of {@link key} and removes its stored entry if {@link owner} is still active.
 *
 * @param storage Target Web Storage instance.
 * @param key Storage key identifier.
 * @param owner Unique symbol identifying the store instance being destroyed.
 */
function releaseOwner(storage: Storage, key: string, owner: symbol): void {
  const owners = activeKeyOwners.get(storage);
  if (owners?.get(key) === owner) {
    owners.delete(key);
    storage.removeItem(key);
  }
}

/**
 * Store feature persisting store state in Web Storage and hydrating it on initialization.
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
