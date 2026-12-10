/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { patchState, signalStoreFeature, withMethods } from '@ngrx/signals';
import { capitalize } from '@shared/utils/string.util';

/**
 * Dynamic PascalCase setter method signatures derived from state keys.
 */
type Setters<T> = {
  [K in keyof T & string as `set${Capitalize<K>}`]: (value: T[K]) => void;
};

/**
 * Store feature generating `set<Property>` mutation methods for each key in {@link initialState}.
 *
 * @template T Type of store state object.
 * @param initialState Initial state object defining the generated setter keys.
 * @returns Signal store feature exposing generated setter methods.
 */
export function withSetters<T extends object>(initialState: T) {
  return signalStoreFeature(
    withMethods(
      (store) =>
        Object.fromEntries(
          Object.keys(initialState).map((key) => [
            `set${capitalize(key)}`,
            (value: unknown): void => patchState(store, (state) => ({ ...state, [key]: value })),
          ]),
        ) as Setters<T>,
    ),
  );
}
