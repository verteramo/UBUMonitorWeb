/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, signal, Signal } from '@angular/core';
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
  withProps,
  withState,
  WritableStateSource,
} from '@ngrx/signals';
import { withSetters } from './setters.feature';
import { withStorage } from './storage.feature';

/**
 * Sort direction for collection items (`'none'` preserves source order).
 */
export type SortDirection = 'asc' | 'desc' | 'none';

/**
 * Base state shared across collection stores.
 */
type CollectionBaseState = {
  term: string;
  selectedIds: number[];
  intersection: boolean;
  sortDirection: SortDirection;
};

/**
 * Derived collection signals accessed internally by store methods.
 */
type CollectionComputedSignals = {
  filteredIds: Signal<number[]>;
  filteredIdsSet: Signal<ReadonlySet<number>>;
  selectedIdsSet: Signal<ReadonlySet<number>>;
  isCompleteSelection: Signal<boolean>;
};

/**
 * Default initial base state for collection stores.
 */
const initialBaseState: CollectionBaseState = {
  term: '',
  selectedIds: [],
  intersection: true,
  sortDirection: 'asc',
};

/**
 * Cyclic transition map for {@link SortDirection}.
 */
const SORT_NEXT: Record<SortDirection, SortDirection> = {
  asc: 'desc',
  desc: 'none',
  none: 'asc',
};

/**
 * Checks whether a filter value differs from its initial default value.
 *
 * @template T Type of filter value.
 * @param currentValue Current filter value in store state.
 * @param initialValue Initial default filter value.
 * @returns `true` if the filter differs from {@link initialValue}; otherwise `false`.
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
 * Store feature providing search, custom domain filters, sorting, selection,
 * filtered-selection intersection, transient hover highlighting, `sessionStorage`
 * persistence, and automatic reset on course change.
 *
 * @template Item Type of collection item.
 * @template Filters Shape of serializable custom filter state.
 * @template ComputedFilters Shape of derived filter properties computed from {@link Filters}.
 * @param config Configuration options for the collection store feature.
 * @returns Signal store feature composed with collection state, computed signals, and methods.
 */
export function withCollection<
  Item,
  Filters extends object = {},
  ComputedFilters extends object = {},
>(config: {
  storageKey: string;
  itemMapFn: (dataset: InstanceType<typeof DatasetStore>) => Signal<ReadonlyMap<number, Item>>;
  labelFn: (item: Item) => string;
  filters?: Filters;
  countableFilters?: readonly (keyof Filters & string)[];
  computeFiltersFn?: (filters: StateSignals<Filters>) => ComputedFilters;
  predicateFn?: (item: Item, filters: StateSignals<Filters> & ComputedFilters) => boolean;
}) {
  const initialFilters = (config.filters ?? {}) as Filters;
  const fullInitialState = { ...initialFilters, ...initialBaseState };
  const countableKeys =
    config.countableFilters ?? (Object.keys(initialFilters) as (keyof Filters & string)[]);
  const countableInitialFilters = Object.fromEntries(
    countableKeys.map((key) => [key, initialFilters[key]]),
  ) as Partial<Filters>;

  const highlightedIdSource = signal<number | null>(null);

  return signalStoreFeature(
    withState(fullInitialState),
    withSetters(fullInitialState),

    withProps(() => ({
      /** Transiently hovered or focused item identifier (not persisted). */
      highlightedId: highlightedIdSource.asReadonly(),
    })),

    withComputed((store) => {
      const dataset = inject(DatasetStore);
      const itemMap = config.itemMapFn(dataset);
      const base = store as unknown as StateSignals<CollectionBaseState>;
      const filterSignals = store as unknown as StateSignals<Filters> &
        Record<string, Signal<unknown>>;

      const computedFilters = config.computeFiltersFn
        ? computed(() => config.computeFiltersFn!(filterSignals))
        : undefined;

      const filters = config.predicateFn
        ? computed(
            () =>
              (computedFilters
                ? Object.assign(Object.create(filterSignals), computedFilters())
                : filterSignals) as StateSignals<Filters> & ComputedFilters,
          )
        : undefined;

      /** Lookup map associating each item identifier with its display label. */
      const labelMap = computed<ReadonlyMap<number, string>>(
        () => new Map([...itemMap()].map(([id, item]) => [id, config.labelFn(item)])),
      );

      /** Identifiers matching the active search term and predicate, ordered by `sortDirection`. */
      const filteredIds = computed<number[]>(() => {
        const normalizedTerm = base.term().trim().toLowerCase();
        const predicate = config.predicateFn;
        const activeFilters = filters?.();
        const labels = labelMap();

        const ids: number[] = [];
        for (const [id, item] of itemMap()) {
          const label = labels.get(id) ?? '';
          if (normalizedTerm && !label.toLowerCase().includes(normalizedTerm)) continue;
          if (predicate && !predicate(item, activeFilters!)) continue;
          ids.push(id);
        }

        const direction = base.sortDirection();
        if (direction === 'none') return ids;

        const factor = direction === 'asc' ? 1 : -1;
        return ids.sort(
          (a, b) => factor * (labels.get(a) ?? '').localeCompare(labels.get(b) ?? ''),
        );
      });

      const filteredIdsSet = computed(() => new Set(filteredIds()));
      const selectedIdsSet = computed(() => new Set(base.selectedIds()));

      /** Selected identifiers intersected with `filteredIds` when `intersection` is enabled. */
      const effectiveIdsSet = computed<ReadonlySet<number>>(() => {
        const selected = base.selectedIds();
        if (!base.intersection() || selected.length === 0) return selectedIdsSet();

        const selectedSet = selectedIdsSet();
        return new Set(filteredIds().filter((id) => selectedSet.has(id)));
      });

      /** Whether at least one item identifier is selected. */
      const hasSelection = computed(() => base.selectedIds().length > 0);

      /** Whether the filtered list is non-empty and all filtered items are selected. */
      const isCompleteSelection = computed(() => {
        const filtered = filteredIds();
        const selectedSet = selectedIdsSet();
        return filtered.length > 0 && filtered.every((id) => selectedSet.has(id));
      });

      /** Whether some—but not all—filtered items are selected. */
      const isPartialSelection = computed(() => {
        if (isCompleteSelection()) return false;
        const filtered = filteredIds();
        const selectedSet = selectedIdsSet();
        return filtered.length > 0 && filtered.some((id) => selectedSet.has(id));
      });

      /** Count of countable domain filters differing from their initial defaults. */
      const activeFiltersCount = computed(() =>
        countableKeys.reduce(
          (count, key) => count + Number(isFilterActive(filterSignals[key](), initialFilters[key])),
          0,
        ),
      );

      return {
        itemMap,
        labelMap,
        filteredIds,
        filteredIdsSet,
        selectedIdsSet,
        effectiveIdsSet,
        hasSelection,
        isCompleteSelection,
        isPartialSelection,
        activeFiltersCount,
      };
    }),

    withMethods((store) => {
      const target = store as unknown as WritableStateSource<Record<string, unknown>> &
        StateSignals<CollectionBaseState> &
        CollectionComputedSignals;

      return {
        /**
         * Updates the transiently highlighted item identifier.
         *
         * @param id Item identifier to highlight, or `null` to clear.
         */
        setHighlightedId(id: number | null): void {
          highlightedIdSource.set(id);
        },

        /**
         * Clears the active search term.
         */
        clearTerm(): void {
          patchState(target, { term: '' });
        },

        /**
         * Toggles whether selected items are intersected with filtered items.
         */
        toggleIntersection(): void {
          patchState(target, { intersection: !target.intersection() });
        },

        /**
         * Cycles sort direction through `'asc' -> 'desc' -> 'none' -> 'asc'`.
         */
        toggleSortDirection(): void {
          patchState(target, { sortDirection: SORT_NEXT[target.sortDirection()] });
        },

        /**
         * Checks whether a given item identifier is selected.
         *
         * @param id Item identifier to check.
         * @returns `true` if selected; otherwise `false`.
         */
        isSelected(id: number): boolean {
          return target.selectedIdsSet().has(id);
        },

        /**
         * Toggles the selection state of a single item identifier.
         *
         * @param id Item identifier to toggle.
         */
        toggleSelection(id: number): void {
          const current = target.selectedIds();
          const selectedIds = target.selectedIdsSet().has(id)
            ? current.filter((currentId) => currentId !== id)
            : [...current, id];
          patchState(target, { selectedIds });
        },

        /**
         * Toggles selection across all currently filtered items while preserving out-of-filter selections.
         */
        toggleFilteredSelection(): void {
          const filtered = target.filteredIds();
          if (filtered.length === 0) return;

          const current = target.selectedIds();
          const selectedIds = target.isCompleteSelection()
            ? current.filter((id) => !target.filteredIdsSet().has(id))
            : Array.from(new Set([...current, ...filtered]));

          patchState(target, { selectedIds });
        },

        /**
         * Clears all selected item identifiers.
         */
        clearSelection(): void {
          patchState(target, { selectedIds: [] });
        },

        /**
         * Merges partial domain filter updates into store state.
         *
         * @param filters Partial filter values to apply.
         */
        patchFilters(filters: Partial<Filters>): void {
          patchState(target, filters);
        },

        /**
         * Resets countable filters to their initial default values.
         */
        clearFilters(): void {
          patchState(target, countableInitialFilters);
        },
      };
    }),

    withStorage(sessionStorage, config.storageKey),

    withHooks({
      /**
       * Resets collection state whenever the active course changes in {@link SessionStore}.
       */
      onInit(store) {
        const sessionStore = inject(SessionStore);
        const target = store as unknown as WritableStateSource<Record<string, unknown>>;
        let previousCourseId: number | undefined = sessionStore.currentCourse()?.id;

        watchState(sessionStore, ({ course }) => {
          if (course?.id !== previousCourseId) {
            previousCourseId = course?.id;
            highlightedIdSource.set(null);
            patchState(target, fullInitialState);
          }
        });
      },
    }),
  );
}

/**
 * Inferred public store contract produced by {@link withCollection}.
 */
export type CollectionStore<Item = unknown> =
  ReturnType<typeof withCollection<Item>> extends SignalStoreFeature<infer _Input, infer Output>
    ? StateSignals<Output['state']> & Output['props'] & Output['methods']
    : never;
