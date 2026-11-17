import { computed, inject, Signal } from '@angular/core';
import {
  patchState,
  signalStore,
  signalStoreFeature,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { withStorage } from './features/storage.feature';

export type LogsTabKey = 'components' | 'events' | 'sections' | 'modules';

/**
 * Estado global de las selecciones de la aplicación.
 */
export type SelectionState = {
  participants: number[];
  components: string[];
  events: string[];
  sections: number[];
  modules: number[];
  grades: number[];
  completions: number[];
  activeLogsTab: LogsTabKey;
};

/**
 * Estado inicial.
 */
const initialState: SelectionState = {
  participants: [],
  components: [],
  events: [],
  sections: [],
  modules: [],
  grades: [],
  completions: [],
  activeLogsTab: 'components',
};

/**
 * Store global para gestionar y sincronizar las selecciones.
 */
export const SelectionStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withStorage(sessionStorage, 'selection'),
  withMethods((store) => ({
    setActiveLogsTab(activeLogsTab: LogsTabKey): void {
      patchState(store, { activeLogsTab });
    },
  })),
);

/**
 * Feature para conectar un store local con una clave del `SelectionStore` global.
 *
 * @template Item Tipo de los elementos de la colección de entrada.
 * @template Id Tipo de los elementos mapeados en la selección.
 * @param key Clave del estado de selección que se va a gestionar.
 * @param collection Señal con la colección de elementos origen.
 * @param mapFn Función para transformar cada elemento al tipo de selección.
 */
export function withSelection<Item, Id = Item>(
  key: keyof SelectionState,
  collection: Signal<Item[]>,
  mapFn?: (value: Item) => Id,
) {
  const getId = (item: Item): Id => mapFn?.(item) ?? (item as unknown as Id);

  const collectionIds = computed(() =>
    mapFn ? collection().map(mapFn) : (collection() as unknown as Id[]),
  );

  return signalStoreFeature(
    withProps(() => {
      const selectionStore = inject(SelectionStore);

      return {
        selectedIds: selectionStore[key] as Signal<Id[]>,
      };
    }),
    withComputed(({ selectedIds }) => ({
      /**
       * Conjunto optimizado en O(1) para comprobar elementos seleccionados.
       */
      selectionIdsSet: computed(() => new Set(selectedIds())),
    })),
    withComputed(({ selectionIdsSet }) => ({
      /**
       * Indica si todos los elementos están seleccionados.
       */
      isCompleteSelection: computed(() => {
        return (
          collectionIds().length > 0 && collectionIds().every((id) => selectionIdsSet().has(id))
        );
      }),
    })),
    withComputed(({ selectionIdsSet, isCompleteSelection }) => ({
      /**
       * Indica si hay una selección parcial (algunos pero no todos).
       */
      isPartialSelection: computed(
        () =>
          !isCompleteSelection() &&
          collectionIds().length > 0 &&
          collectionIds().some((id) => selectionIdsSet().has(id)),
      ),
    })),
    withMethods(({ selectionIdsSet }) => ({
      /**
       * Comprueba si un elemento individual está seleccionado.
       *
       * @param item Elemento que se desea comprobar.
       * @returns `true` si el elemento está seleccionado; de lo contrario, `false`.
       */
      isSelected(item: Item): boolean {
        return selectionIdsSet().has(getId(item));
      },
    })),
    withMethods((store) => {
      const selectionStore = inject(SelectionStore);

      return {
        /**
         * Alterna la selección de un elemento específico.
         *
         * @param item Elemento cuyo estado de selección se quiere cambiar.
         */
        toggleItem(item: Item): void {
          const currentCollection = selectionStore[key]() as Id[];
          const id = getId(item);

          if (store.isSelected(item)) {
            patchState(selectionStore as any, {
              [key]: currentCollection.filter((currentId) => currentId !== id),
            });
          } else {
            patchState(selectionStore as any, {
              [key]: [...currentCollection, id],
            });
          }
        },

        /**
         * Alterna la selección de todos los elementos disponibles.
         */
        toggleItems(): void {
          if (collectionIds().length > 0) {
            const currentCollection = selectionStore[key]() as Id[];

            if (store.isCompleteSelection()) {
              const itemsSet = new Set(collectionIds());

              patchState(selectionStore as any, {
                [key]: currentCollection.filter((curr) => !itemsSet.has(curr)),
              });
            } else {
              const missing = collectionIds().filter((curr) => !store.selectionIdsSet().has(curr));

              patchState(selectionStore as any, {
                [key]: [...currentCollection, ...missing],
              });
            }
          }
        },

        /**
         * Limpia la selección actual.
         */
        clearSelection(): void {
          patchState(selectionStore as any, { [key]: [] });
        },
      };
    }),
  );
}
