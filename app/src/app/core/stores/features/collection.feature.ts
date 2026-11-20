/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, Signal } from '@angular/core';
import { DatasetStore } from '@core/stores/dataset.store';
import { SessionStore } from '@core/stores/session.store';
import {
  patchState,
  signalStoreFeature,
  StateSignals,
  watchState,
  withComputed,
  withHooks,
  withMethods,
  withState,
  WritableStateSource,
} from '@ngrx/signals';
import { withSetters } from './setters.feature';
import { withStorage } from './storage.feature';

/**
 * Base state shared across every collection store.
 */
type CollectionBaseState<Id> = {
  term: string;
  selectedIds: Id[];
};

/**
 * Determines whether a filter is currently active by comparing its current value
 * against its initial default value.
 *
 * @param currentValue Current filter value in store state.
 * @param initialValue Initial default filter value.
 * @returns `true` if the filter differs from its initial value.
 */
function isFilterActive<T>(currentValue: T, initialValue: T): boolean {
  if (Array.isArray(currentValue) && Array.isArray(initialValue)) {
    return (
      currentValue.length !== initialValue.length ||
      currentValue.some((value, index) => value !== initialValue[index])
    );
  }
  return currentValue !== initialValue;
}

/**
 * Unified store feature providing search, custom domain filters, selection,
 * `sessionStorage` persistence, and automatic course-change reset while preserving
 * the original item order from the data source.
 *
 * @param config Configuration options for the collection store feature.
 * @returns A signal store feature composed with collection state, computed signals, and methods.
 */
export function withCollection<
  Item,
  Id,
  Filters extends object = {},
  ComputedFilters extends object = {},
>(config: {
  /** Key used to persist the search term, filter values, and selection in `sessionStorage`. */
  storageKey: string;

  /** Selector function returning the reactive source items signal from `DatasetStore`. */
  itemsFn: (dataset: InstanceType<typeof DatasetStore>) => Signal<Item[]>;

  /** Function that extracts the unique identifier from an item for selection and map lookups. */
  idFn: (item: Item) => Id;

  /** Function that extracts the searchable string from an item for text-based filtering. */
  searchFn: (item: Item) => string;

  /** Optional function that extracts the display label for an item (defaults to `searchFn`). */
  labelFn?: (item: Item) => string;

  /** Optional object containing the initial serializable filter state specific to this collection. */
  filters?: Filters;

  /**
   * Optional memoized computation function (e.g. converting arrays into `Set` instances
   * for $O(1)$ lookups) while keeping raw serializable arrays in store state.
   */
  computeFiltersFn?: (filters: StateSignals<Filters>) => ComputedFilters;

  /**
   * Optional domain predicate evaluated alongside the search term, receiving destructurable
   * filter signals merged with any derived properties returned by `computeFiltersFn`.
   */
  predicateFn?: (item: Item, filters: StateSignals<Filters> & ComputedFilters) => boolean;
}) {
  const initialFilters = (config.filters ?? {}) as Filters;
  const filterKeys = Object.keys(initialFilters) as (keyof Filters & string)[];
  const getLabel = config.labelFn ?? config.searchFn;

  return signalStoreFeature(
    withState<CollectionBaseState<Id>>({
      term: '',
      selectedIds: [],
    }),

    withState(initialFilters),

    withSetters({ ...initialFilters, term: '' }),

    withComputed((store) => {
      const dataset = inject(DatasetStore);
      const items = config.itemsFn(dataset);
      const baseSignals = store as unknown as StateSignals<CollectionBaseState<Id>>;
      const filterSignals = store as unknown as StateSignals<Filters> &
        Record<string, Signal<unknown>>;

      const computedFilters = config.computeFiltersFn
        ? computed(() => config.computeFiltersFn!(filterSignals))
        : undefined;

      /**
       * Identifiers matching the active search term and domain predicate, preserving
       * the original order of items from the dataset.
       */
      const filteredIds = computed(() => {
        const normalizedTerm = baseSignals.term().trim().toLowerCase();
        let result = items();

        if (normalizedTerm) {
          result = result.filter((item) =>
            config.searchFn(item).toLowerCase().includes(normalizedTerm),
          );
        }

        if (config.predicateFn) {
          const filterContext = computedFilters
            ? (Object.assign(
                Object.create(filterSignals),
                computedFilters(),
              ) as StateSignals<Filters> & ComputedFilters)
            : (filterSignals as StateSignals<Filters> & ComputedFilters);

          result = result.filter((item) => config.predicateFn!(item, filterContext));
        }

        return result.map(config.idFn);
      });

      const selectionIdsSet = computed(() => new Set(baseSignals.selectedIds()));
      const isCompleteSelection = computed(
        () => filteredIds().length > 0 && filteredIds().every((id) => selectionIdsSet().has(id)),
      );
      const isPartialSelection = computed(
        () =>
          !isCompleteSelection() &&
          filteredIds().length > 0 &&
          filteredIds().some((id) => selectionIdsSet().has(id)),
      );

      return {
        items,
        filteredIds,
        selectionIdsSet,
        isCompleteSelection,
        isPartialSelection,
        hasSelection: computed(() => baseSignals.selectedIds().length > 0),
        itemsById: computed(() => new Map(items().map((item) => [config.idFn(item), item]))),
        labelsById: computed(
          () => new Map(items().map((item) => [config.idFn(item), getLabel(item)])),
        ),
        activeFiltersCount: computed(() =>
          filterKeys.reduce(
            (count, key) =>
              count + Number(isFilterActive(filterSignals[key](), initialFilters[key])),
            0,
          ),
        ),
      };
    }),

    withMethods((store) => {
      const stateSource = store as unknown as WritableStateSource<Record<string, unknown>>;
      const baseStore = store as unknown as StateSignals<CollectionBaseState<Id>> & {
        filteredIds: Signal<Id[]>;
        selectionIdsSet: Signal<Set<Id>>;
        isCompleteSelection: Signal<boolean>;
      };

      return {
        /** Clears the active search term. */
        clearTerm(): void {
          patchState(stateSource, { term: '' });
        },

        /**
         * Checks whether a given item identifier is currently selected.
         *
         * @param id Item identifier to check.
         * @returns `true` if selected.
         */
        isSelected(id: Id): boolean {
          return baseStore.selectionIdsSet().has(id);
        },

        /**
         * Toggles the selection state of a single item identifier.
         *
         * @param id Item identifier to toggle.
         */
        toggleItem(id: Id): void {
          const current = baseStore.selectedIds();
          patchState(stateSource, {
            selectedIds: baseStore.selectionIdsSet().has(id)
              ? current.filter((currentId) => currentId !== id)
              : [...current, id],
          });
        },

        /**
         * Toggles selection across all currently visible (`filteredIds`) items.
         * Deselects visible items if all are already selected; otherwise selects any missing ones.
         */
        toggleItems(): void {
          const visibleIds = baseStore.filteredIds();
          if (visibleIds.length === 0) return;

          const current = baseStore.selectedIds();

          if (baseStore.isCompleteSelection()) {
            const visibleSet = new Set(visibleIds);
            patchState(stateSource, {
              selectedIds: current.filter((id) => !visibleSet.has(id)),
            });
          } else {
            const selectionSet = baseStore.selectionIdsSet();
            const missing = visibleIds.filter((id) => !selectionSet.has(id));
            patchState(stateSource, {
              selectedIds: [...current, ...missing],
            });
          }
        },

        /** Clears all selected item identifiers. */
        clearSelection(): void {
          patchState(stateSource, { selectedIds: [] });
        },

        /**
         * Updates a single domain filter value in store state.
         *
         * @param key Filter property key.
         * @param value New filter value.
         */
        setFilter<K extends keyof Filters & string>(key: K, value: Filters[K]): void {
          patchState(stateSource, { [key]: value });
        },

        /**
         * Merges a partial set of domain filter updates into store state.
         *
         * @param filters Partial filter values to apply.
         */
        patchFilters(filters: Partial<Filters>): void {
          patchState(stateSource, filters);
        },

        /** Resets all domain filters and the search term back to their initial values. */
        cleanFilters(): void {
          patchState(stateSource, { ...initialFilters, term: '' });
        },
      };
    }),

    withStorage(sessionStorage, config.storageKey),

    withHooks({
      onInit(store) {
        const sessionStore = inject(SessionStore);
        const stateSource = store as unknown as WritableStateSource<Record<string, unknown>>;
        let previousCourseId: number | undefined = sessionStore.currentCourse()?.id;

        watchState(sessionStore, ({ course }) => {
          if (course?.id !== previousCourseId) {
            previousCourseId = course?.id;
            patchState(stateSource, { ...initialFilters, term: '', selectedIds: [] });
          }
        });
      },
    }),
  );
}
