/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { patchState, signalStoreFeature, watchState, withHooks } from '@ngrx/signals';

/**
 * Feature que permite persistir un store completo en un Storage.
 *
 * @param storage Instancia del Storage (sessionStorage, localStorage, ...).
 * @param key Clave de almacenamiento.
 */
export function withStorage(storage: Storage, key: string) {
  return signalStoreFeature(
    withHooks((store) => ({
      onInit() {
        const item = storage.getItem(key);

        if (item) {
          try {
            patchState(store, JSON.parse(item));
          } catch (e) {
            console.error(`ERROR: Can not parse storage key: '${key}'`, item, e);
          }
        }

        watchState(store, (state) => {
          storage.setItem(key, JSON.stringify(state));
        });
      },
    })),
  );
}
