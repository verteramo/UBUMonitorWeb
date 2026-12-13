/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  getState,
  patchState,
  signalStoreFeature,
  type,
  watchState,
  withHooks,
  withMethods,
} from '@ngrx/signals';

/**
 * Persistence lifecycle and serialization options for {@link withStorage}.
 *
 * @template T Type of store state slice.
 */
export type StorageOptions<T extends Record<string, unknown> = Record<string, unknown>> = {
  /** Removes the stored entry when the owning store instance is destroyed. */
  clearOnDestroy?: boolean;

  /** Optional allowlist of state keys to persist instead of the entire state object. */
  pick?: readonly (keyof T)[];

  /** Optional predicate determining whether the current state snapshot should be persisted or evicted. */
  shouldPersist?: (state: T) => boolean;
};

/** Tracks the active store token owning each key per `Storage` instance. */
const activeOwners = new WeakMap<Storage, Map<string, symbol>>();

function projectState<T extends Record<string, unknown>>(
  state: T,
  pick?: readonly (keyof T)[],
): Partial<T> {
  if (!pick) return state;

  const projected: Partial<T> = {};
  for (const key of pick) {
    projected[key] = state[key];
  }
  return projected;
}

/**
 * Store feature persisting store state in Web Storage and hydrating it on initialization.
 * Deduplicates writes by comparing serialized snapshots so changes to non-persisted keys
 * do not trigger redundant storage I/O.
 *
 * @template T Type of store state slice.
 * @param storage Target Web Storage instance (`sessionStorage`, `localStorage`, etc.).
 * @param key Storage key identifier.
 * @param options Optional persistence lifecycle and projection settings.
 * @returns Signal store feature managing state hydration, persistence, and cleanup.
 */
export function withStorage<T extends Record<string, unknown> = Record<string, unknown>>(
  storage: Storage,
  key: string,
  options?: StorageOptions<T>,
) {
  const ownerToken = Symbol(key);
  let lastSerialized: string | null = null;
  let isDestroyed = false;

  const isOwner = (): boolean => activeOwners.get(storage)?.get(key) === ownerToken;

  const writeSnapshot = (state: T, force = false): void => {
    if (isDestroyed || !isOwner()) return;

    if (options?.shouldPersist && !options.shouldPersist(state)) {
      if (lastSerialized !== null) {
        lastSerialized = null;
        storage.removeItem(key);
      }
      return;
    }

    const serialized = JSON.stringify(projectState(state, options?.pick));
    if (!force && serialized === lastSerialized) return;

    lastSerialized = serialized;
    storage.setItem(key, serialized);
  };

  return signalStoreFeature(
    { state: type<T>() },

    withMethods((store) => ({
      /**
       * Synchronously writes the current store state snapshot to {@link storage},
       * bypassing Angular's asynchronous reactive effect flush.
       */
      persistStorage(): void {
        writeSnapshot(getState(store), true);
      },

      /**
       * Removes the persisted entry for {@link key} from {@link storage}.
       */
      clearStorage(): void {
        lastSerialized = null;
        storage.removeItem(key);
      },
    })),

    withHooks((store) => ({
      onInit(): void {
        let owners = activeOwners.get(storage);
        if (!owners) {
          owners = new Map<string, symbol>();
          activeOwners.set(storage, owners);
        }
        owners.set(key, ownerToken);

        const raw = storage.getItem(key);
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as T;
            const projected = projectState(parsed, options?.pick);
            lastSerialized = JSON.stringify(projected);
            patchState(store, projected);
          } catch (e) {
            console.error(`ERROR: Cannot parse storage key '${key}'`, raw, e);
          }
        }

        watchState(store, (state) => writeSnapshot(state));
      },

      onDestroy(): void {
        isDestroyed = true;
        if (options?.clearOnDestroy && isOwner()) {
          activeOwners.get(storage)?.delete(key);
          storage.removeItem(key);
        }
      },
    })),
  );
}
