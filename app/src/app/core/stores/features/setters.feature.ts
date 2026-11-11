/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { toPascalCase } from '@core/utils/string.utils';
import { patchState, signalStoreFeature, withMethods } from '@ngrx/signals';

/**
 * Tipo que construye dinámicamente los métodos setters en formato PascalCase
 * a partir de un conjunto exacto de claves literales.
 */
type Setters<T> = {
  [K in keyof T & string as `set${Capitalize<K>}`]: (value: T[K]) => void;
};

// withMethods(
//   (store) =>
//     Object.fromEntries(
//       keys.map((key) => [
//         `set${toPascalCase(String(key))}`,
//         (value: unknown): void => {
//           patchState(store, (state) => {
//             const updatedState = { ...state, [key]: value };
//             store.save(extractLoadingFromState(updatedState));
//             return updatedState;
//           });
//         },
//       ]),
//     ) as PreferenceSetters,
// ),

/**
 * Feature genérica para generar setters automáticos a partir de un array de claves tipadas.
 */
export function withSetters<T extends object, S extends object>(object: T, onChange?: (state: S) => void) {
  return signalStoreFeature(
    withMethods(
      (store) =>
        Object.fromEntries(
          Object.keys(object).map((key) => [
            `set${toPascalCase(key)}`,
            (value: unknown): void =>
              patchState(store, (state) => {
                const newState = { ...state, [key]: value };
                onChange?.(newState as unknown as S);
                return newState;
              }),
          ]),
        ) as Setters<T>,
    ),
  );
}
