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
  SignalStoreFeature,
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
 * Sort direction state for collection items (`null` preserves source order).
 */
export type SortDirection = 'asc' | 'desc' | null;

/**
 * Base state shared across every collection store.
 */
type CollectionBaseState<Id> = {
  term: string;
  selectedIds: Id[];
  isIntersected: boolean;
  sortDirection: SortDirection;
};

/**
 * Utility type extracting public signals, computed properties, and methods
 * produced by `@ngrx/signals` {@link SignalStoreFeature}.
 */
type ExtractFeatureMembers<Feature> =
  Feature extends SignalStoreFeature<infer _Input, infer Output>
    ? StateSignals<Output['state']> & Output['props'] & Output['methods']
    : never;

/**
 * Inferred public store contract produced by {@link withCollection}.
 * Derived automatically from `withCollection` return type to avoid manual type duplication.
 */
export type CollectionStore<Id, Item = unknown> = ExtractFeatureMembers<
  ReturnType<typeof withCollection<Item, Id>>
>;

/**
 * Determines whether filter is currently active by comparing current value
 * against initial default value. Performs shallow element-by-element equality
 * checks when both values are arrays.
 *
 * @template T Type of filter value.
 * @param currentValue Current filter value in store state.
 * @param initialValue Initial default filter value.
 * @returns `true` if filter differs from initial value; otherwise `false`.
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
 * Unified store feature providing search, custom domain filters, persistent sorting,
 * selection, filtered-selection intersection scope, `sessionStorage` persistence, and
 * automatic course-change reset.
 *
 * @template Item Type of collection item.
 * @template Id Type of unique item identifier.
 * @template Filters Shape of serializable custom filter state.
 * @template ComputedFilters Shape of derived filter properties computed from `Filters`.
 * @param config Configuration options for collection store feature.
 * @returns Signal store feature composed with collection state, computed signals, and methods.
 */
export function withCollection<
  Item,
  Id,
  Filters extends object = {},
  ComputedFilters extends object = {},
>(config: {
  /** Key used to persist search term, filter values, scope, sort order, and selection in `sessionStorage`. */
  storageKey: string;

  /** Selector function returning reactive source items signal from {@link DatasetStore}. */
  itemsFn: (dataset: InstanceType<typeof DatasetStore>) => Signal<Item[]>;

  /** Function extracting unique identifier from item for selection and map lookups. */
  idFn: (item: Item) => Id;

  /** Function extracting searchable string from item for text-based filtering. */
  searchFn: (item: Item) => string;

  /** Optional function extracting display label for item (defaults to `searchFn`). */
  labelFn?: (item: Item) => string;

  /** Optional object containing initial serializable filter state specific to collection. */
  filters?: Filters;

  /**
   * Optional subset of filter keys managed inside the filter dropdown menu.
   * Governs both `activeFiltersCount` (badge) and `cleanFilters()` reset scope,
   * leaving standalone toolbar quick-filters (e.g. visibility toggle) untouched.
   * Defaults to all keys in `filters`.
   */
  menuFilterKeys?: readonly (keyof Filters & string)[];

  /**
   * Optional memoized computation function deriving helper structures while keeping
   * raw serializable values in store state (e.g., converting arrays into `Set` instances
   * for $O(1)$ lookups).
   */
  computeFiltersFn?: (filters: StateSignals<Filters>) => ComputedFilters;

  /**
   * Optional domain predicate evaluated alongside search term, receiving destructurable
   * filter signals merged with derived properties returned by `computeFiltersFn`.
   */
  predicateFn?: (item: Item, filters: StateSignals<Filters> & ComputedFilters) => boolean;
}) {
  const initialFilters = (config.filters ?? {}) as Filters;
  const allFilterKeys = Object.keys(initialFilters) as (keyof Filters & string)[];
  const menuKeys = config.menuFilterKeys ?? allFilterKeys;
  const menuInitialFilters = Object.fromEntries(
    menuKeys.map((key) => [key, initialFilters[key]]),
  ) as Partial<Filters>;
  const getLabel = config.labelFn ?? config.searchFn;

  return signalStoreFeature(
    withState<CollectionBaseState<Id>>({
      term: '',
      selectedIds: [],
      isIntersected: true,
      sortDirection: 'asc',
    }),

    withState(initialFilters),

    withSetters({
      ...initialFilters,
      term: '',
      isIntersected: true,
      sortDirection: 'asc' as SortDirection,
    }),

    withComputed((store) => {
      const dataset = inject(DatasetStore);
      const items = config.itemsFn(dataset);
      const baseSignals = store as unknown as StateSignals<CollectionBaseState<Id>>;
      const filterSignals = store as unknown as StateSignals<Filters> &
        Record<string, Signal<unknown>>;

      const computedFilters = config.computeFiltersFn
        ? computed(() => config.computeFiltersFn!(filterSignals))
        : undefined;

      /** Lookup map associating each item identifier with full item entity. */
      const itemsById = computed(() => new Map(items().map((item) => [config.idFn(item), item])));

      /** Lookup map associating each item identifier with resolved display label. */
      const labelsById = computed(
        () => new Map(items().map((item) => [config.idFn(item), getLabel(item)])),
      );

      /**
       * Identifiers matching active search term and domain predicate, ordered
       * according to active `sortDirection`.
       *
       * Evaluation pipeline:
       * 1. Case-insensitive substring filter against `searchFn`.
       * 2. Custom `predicateFn` evaluated against prototype-linked `filterContext`
       *    (combining `filterSignals` with memoized `computedFilters` without invoking
       *    signal getters prematurely).
       * 3. Locale-aware alphabetical sort on resolved labels when `sortDirection` is non-null.
       */
      const filteredIds = computed(() => {
        let result = items();

        const normalizedTerm = baseSignals.term().trim().toLowerCase();
        if (normalizedTerm) {
          result = result.filter((item) =>
            config.searchFn(item).toLowerCase().includes(normalizedTerm),
          );
        }

        if (config.predicateFn) {
          // Prototype-inherit `filterSignals` so reactive signal getters remain intact
          // while overlaying memoized `computedFilters` properties.
          const filterContext = computedFilters
            ? (Object.assign(
                Object.create(filterSignals),
                computedFilters(),
              ) as StateSignals<Filters> & ComputedFilters)
            : (filterSignals as StateSignals<Filters> & ComputedFilters);

          result = result.filter((item) => config.predicateFn!(item, filterContext));
        }

        const ids = result.map(config.idFn);
        const dir = baseSignals.sortDirection();
        if (!dir) {
          return ids;
        }

        const labels = labelsById();
        const factor = dir === 'asc' ? 1 : -1;

        return ids.sort((a, b) => {
          const labelA = labels.get(a) ?? String(a);
          const labelB = labels.get(b) ?? String(b);
          return factor * labelA.localeCompare(labelB);
        });
      });

      const filteredIdsSet = computed(() => new Set(filteredIds()));
      const selectedIdsSet = computed(() => new Set(baseSignals.selectedIds()));

      /**
       * Effective selected identifiers accounting for whether selection is intersected
       * with currently filtered (`filteredIds`) items. Preserves `filteredIds` sort order
       * when intersected.
       */
      const intersectedIds = computed<Id[]>(() => {
        const selected = baseSignals.selectedIds();
        if (!baseSignals.isIntersected() || selected.length === 0) {
          return selected;
        }

        const selectedSet = selectedIdsSet();
        return filteredIds().filter((id) => selectedSet.has(id));
      });

      const intersectedIdsSet = computed(() => new Set(intersectedIds()));

      /** `true` when filtered list is non-empty and every filtered item is selected. */
      const isCompleteSelection = computed(
        () => filteredIds().length > 0 && filteredIds().every((id) => selectedIdsSet().has(id)),
      );

      /** `true` when at least one—but not all—filtered item is selected (indeterminate checkbox state). */
      const isPartialSelection = computed(
        () =>
          !isCompleteSelection() &&
          filteredIds().length > 0 &&
          filteredIds().some((id) => selectedIdsSet().has(id)),
      );

      return {
        items,
        itemsById,
        labelsById,
        filteredIds,
        filteredIdsSet,
        selectedIdsSet,
        intersectedIds,
        intersectedIdsSet,
        isCompleteSelection,
        isPartialSelection,
        hasSelection: computed(() => baseSignals.selectedIds().length > 0),
        activeFiltersCount: computed(() =>
          menuKeys.reduce(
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
        filteredIdsSet: Signal<Set<Id>>;
        selectedIdsSet: Signal<Set<Id>>;
        isCompleteSelection: Signal<boolean>;
      };

      return {
        /** Clears active search term. */
        clearTerm(): void {
          patchState(stateSource, { term: '' });
        },

        /**
         * Toggles whether selected items are intersected with currently filtered items.
         */
        toggleIntersected(): void {
          patchState(stateSource, { isIntersected: !baseStore.isIntersected() });
        },

        /**
         * Cycles persisted sort direction through `'asc' -> 'desc' -> null -> 'asc'`.
         */
        toggleSortDirection(): void {
          const current = baseStore.sortDirection();
          const next: SortDirection = current === null ? 'asc' : current === 'asc' ? 'desc' : null;
          patchState(stateSource, { sortDirection: next });
        },

        /**
         * Checks whether given item identifier is currently selected.
         *
         * @param id Item identifier to check.
         * @returns `true` if item is selected; otherwise `false`.
         */
        isSelected(id: Id): boolean {
          return baseStore.selectedIdsSet().has(id);
        },

        /**
         * Toggles selection state of single item identifier.
         *
         * @param id Item identifier to toggle.
         */
        toggleItem(id: Id): void {
          const current = baseStore.selectedIds();
          patchState(stateSource, {
            selectedIds: baseStore.selectedIdsSet().has(id)
              ? current.filter((currentId) => currentId !== id)
              : [...current, id],
          });
        },

        /**
         * Toggles selection across all currently filtered (`filteredIds`) items.
         * Deselects filtered items if all are already selected; otherwise selects missing items
         * while preserving existing out-of-filter selections.
         */
        toggleItems(): void {
          const filtered = baseStore.filteredIds();
          if (filtered.length === 0) return;

          const current = baseStore.selectedIds();

          if (baseStore.isCompleteSelection()) {
            const filteredSet = baseStore.filteredIdsSet();
            patchState(stateSource, {
              selectedIds: current.filter((id) => !filteredSet.has(id)),
            });
          } else {
            const selectedSet = baseStore.selectedIdsSet();
            const missing = filtered.filter((id) => !selectedSet.has(id));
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
         * Merges partial set of domain filter updates into store state.
         *
         * @param filters Partial filter values to apply.
         */
        patchFilters(filters: Partial<Filters>): void {
          patchState(stateSource, filters);
        },

        /** Resets filters managed inside the dropdown menu back to their initial values. */
        cleanFilters(): void {
          patchState(stateSource, menuInitialFilters);
        },
      };
    }),

    withStorage(sessionStorage, config.storageKey),

    withHooks({
      onInit(store) {
        const sessionStore = inject(SessionStore);
        const stateSource = store as unknown as WritableStateSource<Record<string, unknown>>;
        let previousCourseId: number | undefined = sessionStore.currentCourse()?.id;

        // Reset full collection state whenever active course changes in SessionStore.
        watchState(sessionStore, ({ course }) => {
          if (course?.id !== previousCourseId) {
            previousCourseId = course?.id;
            patchState(stateSource, {
              ...initialFilters,
              term: '',
              selectedIds: [],
              isIntersected: true,
              sortDirection: 'asc',
            });
          }
        });
      },
    }),
  );
}
