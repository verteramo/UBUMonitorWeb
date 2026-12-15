/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LOCALE_ID, computed, inject } from '@angular/core';
import { SortDirection } from '@angular/material/sort';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { formatTimestampMs, secondsToMs } from '@shared/utils/date.util';
import { TabularExportData, expandDetailedTimestampColumns } from '@shared/utils/export.util';

/*********************************************************************
 * Constants & Types
 ********************************************************************/

/** Absolute minimum pixel width allowed for any column. */
export const MIN_COLUMN_WIDTH = 76;

/** Default maximum pixel width applied during initial auto-layout measurement. */
export const MAX_INITIAL_COLUMN_WIDTH = 180;

/** Maximum number of unique values indexed per column for filter autocomplete suggestions. */
const MAX_DISTINCT_FOR_SUGGESTIONS = 150;

/** Supported value formatting types for tabular columns. */
export type TabularColumnType = 'text' | 'timestamp';

/**
 * Column metadata defining layout, value type, pinning, filtering, and autocomplete behavior
 * for tabular projections and {@link DataTableComponent}.
 */
export type TabularColumn = {
  key: string;
  label: string;
  type?: TabularColumnType;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  sticky?: boolean;
  filterable?: boolean;
  autocomplete?: boolean;
};

/**
 * Generic key-value record representing a row in {@link DataTableComponent}.
 */
export type TableRow = Record<string, unknown>;

/**
 * Reactive state slice managed by {@link DataTableStore}.
 */
export type DataTableState = {
  columns: readonly TabularColumn[];
  rows: readonly TableRow[];
  containerWidth: number;
  hasLockedInitialWidths: boolean;
  lockedWidths: Record<string, number>;
  customWidths: Record<string, number>;
  stickyOverrides: Record<string, boolean>;
  resizingColumnKey: string | null;
  columnFilters: Record<string, string>;
  columnOrder: string[];
  columnDistinctValues: Record<string, readonly string[]>;
  sortActive: string;
  sortDirection: SortDirection;
  pageIndex: number;
  pageSize: number;
};

const initialState: DataTableState = {
  columns: [],
  rows: [],
  containerWidth: 0,
  hasLockedInitialWidths: false,
  lockedWidths: {},
  customWidths: {},
  stickyOverrides: {},
  resizingColumnKey: null,
  columnFilters: {},
  columnOrder: [],
  columnDistinctValues: {},
  sortActive: '',
  sortDirection: '',
  pageIndex: 0,
  pageSize: 25,
};

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Formats a raw cell value according to its column metadata and locale,
 * falling back to `'-'` for nullish or empty values.
 *
 * @param value Raw cell value.
 * @param column Optional column metadata describing the cell type.
 * @param locale Angular locale identifier (`LOCALE_ID`).
 * @returns Formatted display string.
 */
export function formatTableCell(
  value: unknown,
  column: Pick<TabularColumn, 'type'> | undefined,
  locale: string,
): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  if (column?.type === 'timestamp' && typeof value === 'number') {
    return formatTimestampMs(secondsToMs(value), locale, 'datetime');
  }

  return String(value);
}

/*********************************************************************
 * Store
 ********************************************************************/

/**
 * Component-scoped NgRx SignalStore managing column ordering, interactive pinning,
 * width distribution, locale-aware filtering, pre-pagination sorting, and autocomplete
 * suggestions for {@link DataTableComponent}.
 */
export const DataTableStore = signalStore(
  withState(initialState),
  withProps(() => ({
    locale: inject(LOCALE_ID),
  })),
  withComputed(({ locale, ...store }) => {
    const isColumnSticky = (column: TabularColumn): boolean =>
      store.stickyOverrides()[column.key] ?? column.sticky === true;

    /**
     * Resolves the ordered list of columns, keeping pinned sticky columns anchored at the start
     * so horizontal sticky offsets never overlap draggable columns.
     */
    const orderedColumns = computed<readonly TabularColumn[]>(() => {
      const cols = store.columns();
      const order = store.columnOrder();

      let resolved: TabularColumn[];
      if (order.length === 0) {
        resolved = [...cols];
      } else {
        const byKey = new Map<string, TabularColumn>(cols.map((col) => [col.key, col]));
        resolved = order
          .map((key) => byKey.get(key))
          .filter((col): col is TabularColumn => col !== undefined);

        for (const col of cols) {
          if (!order.includes(col.key)) {
            resolved.push(col);
          }
        }
      }

      const stickyCols = resolved.filter((col) => isColumnSticky(col));
      const regularCols = resolved.filter((col) => !isColumnSticky(col));
      return [...stickyCols, ...regularCols];
    });

    /** Number of leading sticky columns anchored on the left edge. */
    const stickyColumnCount = computed(
      () => orderedColumns().filter((col) => isColumnSticky(col)).length,
    );

    /** Ordered primary column keys rendered in the main header and data rows. */
    const displayedColumns = computed(() => orderedColumns().map((col) => col.key));

    /** Ordered secondary column keys rendered in the per-column filter header row. */
    const filterColumnIds = computed(() => orderedColumns().map((col) => `${col.key}__filter`));

    /** Normalized `[columnKey, lowercaseQuery]` entries for active per-column text filters. */
    const activeFilterEntries = computed<readonly [string, string][]>(() => {
      const entries: [string, string][] = [];
      for (const [key, value] of Object.entries(store.columnFilters())) {
        const trimmed = value.trim().toLowerCase();
        if (trimmed.length > 0) {
          entries.push([key, trimmed]);
        }
      }
      return entries;
    });

    /** Rows matching all active per-column filters (returns source reference in O(1) when unfiltered). */
    const filteredRows = computed<readonly TableRow[]>(() => {
      const rows = store.rows();
      const filters = activeFilterEntries();
      if (filters.length === 0) {
        return rows;
      }

      const colsByKey = new Map(store.columns().map((col) => [col.key, col]));
      const result: TableRow[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let matches = true;

        for (let j = 0; j < filters.length; j++) {
          const [key, term] = filters[j];
          if (!formatTableCell(row[key], colsByKey.get(key), locale).toLowerCase().includes(term)) {
            matches = false;
            break;
          }
        }

        if (matches) {
          result.push(row);
        }
      }

      return result;
    });

    /**
     * Filtered rows ordered by active sort column and direction, preserving
     * input order in O(1) when no explicit sort is active.
     */
    const sortedRows = computed<readonly TableRow[]>(() => {
      const rows = filteredRows();
      const active = store.sortActive();
      const direction = store.sortDirection();

      if (!active || !direction || rows.length <= 1) {
        return rows;
      }

      const factor = direction === 'asc' ? 1 : -1;
      const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });

      return [...rows].sort((a, b) => {
        const va = a[active];
        const vb = b[active];
        if (va === vb) return 0;
        if (va === null || va === undefined || va === '') return 1;
        if (vb === null || vb === undefined || vb === '') return -1;
        if (typeof va === 'number' && typeof vb === 'number') {
          return (va - vb) * factor;
        }
        return collator.compare(String(va), String(vb)) * factor;
      });
    });

    /** Total number of rows after applying active column filters. */
    const totalFilteredCount = computed(() => sortedRows().length);

    /** Current page slice passed to `MatTable` so DOM rendering stays O(pageSize). */
    const pagedRows = computed<readonly TableRow[]>(() => {
      const rows = sortedRows();
      const size = store.pageSize();
      const start = store.pageIndex() * size;
      return rows.slice(start, start + size);
    });

    /**
     * Final pixel width per column once initial DOM widths are locked,
     * distributing any spare viewport width proportionally across columns.
     */
    const resolvedColumnWidths = computed<Record<string, number>>(() => {
      if (!store.hasLockedInitialWidths()) {
        return {};
      }

      const overrides = store.customWidths();
      const locked = store.lockedWidths();
      const cols = orderedColumns();
      const baseWidths: Record<string, number> = {};

      for (const col of cols) {
        const floor = Math.max(MIN_COLUMN_WIDTH, col.minWidth ?? 0);
        const preferred = overrides[col.key] ?? col.width ?? locked[col.key] ?? floor;
        baseWidths[col.key] = Math.max(floor, preferred);
      }

      const baseTotal = cols.reduce((sum, col) => sum + baseWidths[col.key], 0);
      const availableWidth = store.containerWidth();

      if (cols.length === 0 || availableWidth <= baseTotal) {
        return baseWidths;
      }

      const extraSpace = availableWidth - baseTotal;
      const expandedWidths: Record<string, number> = {};
      let distributed = 0;

      cols.forEach((col, index) => {
        if (index === cols.length - 1) {
          expandedWidths[col.key] = baseWidths[col.key] + (extraSpace - distributed);
        } else {
          const share = Math.floor((baseWidths[col.key] / baseTotal) * extraSpace);
          expandedWidths[col.key] = baseWidths[col.key] + share;
          distributed += share;
        }
      });

      return expandedWidths;
    });

    /** Total rendered width of the table in pixels, or `null` during initial auto-layout measurement. */
    const totalTableWidth = computed<number | null>(() => {
      if (!store.hasLockedInitialWidths()) {
        return null;
      }
      const widths = resolvedColumnWidths();
      return orderedColumns().reduce((sum, col) => sum + widths[col.key], 0);
    });

    return {
      orderedColumns,
      stickyColumnCount,
      displayedColumns,
      filterColumnIds,
      sortedRows,
      totalFilteredCount,
      pagedRows,
      resolvedColumnWidths,
      totalTableWidth,
    };
  }),
  withMethods(({ locale, ...store }) => ({
    /**
     * Replaces the active dataset rows, resets pagination to the first page,
     * and invalidates lazily computed autocomplete suggestions.
     *
     * @param rows Incoming table rows.
     */
    setRows(rows: readonly TableRow[]): void {
      if (store.rows() === rows) {
        return;
      }
      patchState(store, { rows, pageIndex: 0, columnDistinctValues: {} });
    },

    /**
     * Updates active sort column and direction, resetting pagination to the first page.
     *
     * @param sortActive Column key to sort by.
     * @param sortDirection Active sort direction (`'asc'`, `'desc'`, or `''`).
     */
    setSort(sortActive: string, sortDirection: SortDirection): void {
      patchState(store, { sortActive, sortDirection, pageIndex: 0 });
    },

    /**
     * Updates the active paginator page index and page size.
     *
     * @param pageIndex Zero-based page index.
     * @param pageSize Number of rows per page.
     */
    setPage(pageIndex: number, pageSize: number): void {
      patchState(store, { pageIndex, pageSize });
    },

    /**
     * Lazily computes and caches sorted distinct formatted values for a column
     * when its filter input receives focus.
     *
     * @param key Column identifier.
     */
    ensureDistinctValues(key: string): void {
      const cached = store.columnDistinctValues();
      if (Object.prototype.hasOwnProperty.call(cached, key)) {
        return;
      }

      const col = store.columns().find((c) => c.key === key);
      if (!col || col.filterable === false || col.autocomplete === false) {
        patchState(store, {
          columnDistinctValues: { ...cached, [key]: [] },
        });
        return;
      }

      const data = store.rows();
      const unique = new Set<string>();
      let exceeded = false;

      for (const row of data) {
        const formatted = formatTableCell(row[col.key], col, locale);
        if (formatted === '-') {
          continue;
        }
        unique.add(formatted);
        if (unique.size > MAX_DISTINCT_FOR_SUGGESTIONS) {
          exceeded = true;
          break;
        }
      }

      const values = exceeded
        ? []
        : [...unique].sort((a, b) =>
            a.localeCompare(b, locale, { numeric: true, sensitivity: 'base' }),
          );

      patchState(store, {
        columnDistinctValues: { ...store.columnDistinctValues(), [key]: values },
      });
    },

    /**
     * Updates the measured viewport width of the table scroll container.
     *
     * @param containerWidth Container width in pixels.
     */
    setContainerWidth(containerWidth: number): void {
      patchState(store, { containerWidth });
    },

    /**
     * Persists a reordered sequence of column keys.
     *
     * @param columnOrder Ordered array of column keys.
     */
    setColumnOrder(columnOrder: string[]): void {
      patchState(store, { columnOrder });
    },

    /**
     * Sets the identifier of the column currently being resized, or `null` when resizing ends.
     *
     * @param resizingColumnKey Target column key or `null`.
     */
    setResizingColumnKey(resizingColumnKey: string | null): void {
      patchState(store, { resizingColumnKey });
    },

    /**
     * Locks the initial DOM-measured widths per column so subsequent filtering,
     * sorting, or pagination keeps columns stable.
     *
     * @param lockedWidths Measured natural widths per column in pixels.
     */
    lockInitialWidths(lockedWidths: Record<string, number>): void {
      patchState(store, {
        lockedWidths,
        hasLockedInitialWidths: true,
      });
    },

    /**
     * Resets column order, width measurements, and pinning overrides when a new column schema is loaded.
     *
     * @param columns New column definitions.
     */
    resetSchema(columns: readonly TabularColumn[]): void {
      if (store.columns() === columns) {
        return;
      }
      patchState(store, {
        columns,
        columnOrder: columns.map((c) => c.key),
        hasLockedInitialWidths: false,
        lockedWidths: {},
        customWidths: {},
        stickyOverrides: {},
        columnDistinctValues: {},
      });
    },

    /**
     * Determines whether a column is pinned horizontally, prioritizing interactive overrides
     * over its initial `sticky` metadata flag.
     *
     * @param column Column definition to evaluate.
     * @returns `true` when the column should remain sticky on horizontal scroll.
     */
    isColumnSticky(column: TabularColumn): boolean {
      return store.stickyOverrides()[column.key] ?? column.sticky === true;
    },

    /**
     * Toggles the pinned (`sticky`) state of a column without mutating its input metadata.
     *
     * @param key Column identifier.
     * @param defaultSticky Fallback sticky flag defined in the column metadata.
     */
    toggleColumnSticky(key: string, defaultSticky: boolean): void {
      const current = store.stickyOverrides()[key] ?? defaultSticky;
      patchState(store, {
        stickyOverrides: { ...store.stickyOverrides(), [key]: !current },
      });
    },

    /**
     * Applies a manual pixel width override for a specific column.
     *
     * @param key Column identifier.
     * @param width Target width in pixels.
     */
    setCustomWidth(key: string, width: number): void {
      patchState(store, {
        customWidths: { ...store.customWidths(), [key]: width },
      });
    },

    /**
     * Clears a column's manual width override, reverting it to its measured or default width.
     *
     * @param key Column identifier.
     */
    resetCustomWidth(key: string): void {
      const next = { ...store.customWidths() };
      delete next[key];
      patchState(store, { customWidths: next });
    },

    /**
     * Updates the active filter query for a specific column and resets pagination to the first page.
     *
     * @param key Column identifier.
     * @param value Raw filter input text.
     */
    setColumnFilter(key: string, value: string): void {
      patchState(store, {
        columnFilters: { ...store.columnFilters(), [key]: value },
        pageIndex: 0,
      });
    },

    /**
     * Formats a raw cell value using the store's active locale and optional column type metadata.
     *
     * @param value Raw cell value.
     * @param column Optional column definition for type-aware formatting.
     * @returns Formatted display string.
     */
    formatCell(value: unknown, column: Pick<TabularColumn, 'type'> | undefined): string {
      return formatTableCell(value, column, locale);
    },

    /**
     * Projects the currently filtered, sorted, and ordered rows into a {@link TabularExportData}
     * structure suitable for CSV and JSON serialization.
     *
     * @returns Tabular export payload matching the active table view.
     */
    toTabularExportData(): TabularExportData {
      const cols = store.orderedColumns();
      const rows = store.sortedRows();

      return {
        headers: cols.map((c) => c.label),
        keys: cols.map((c) => c.key),
        rows: rows.map((row) =>
          cols.map((col) => {
            const raw = row[col.key];
            if (raw === null || raw === undefined || raw === '') return '';
            if (col.type === 'timestamp' && typeof raw === 'number') {
              return formatTimestampMs(secondsToMs(raw), locale, 'datetime');
            }
            return raw;
          }),
        ),
      };
    },

    /**
     * Projects the active table rows into a detailed {@link TabularExportData} structure
     * expanding any `'timestamp'` column into atomic calendar/time columns (`Year`, `Month`,
     * `Day`, `Hour`, `Minute`, `Second`), or returns `null` when no timestamp column exists.
     *
     * @returns Detailed tabular export payload, or `null` if no timestamp column is present.
     */
    toDetailedTabularExportData(): TabularExportData | null {
      const cols = store.orderedColumns();
      const tsIndex = cols.findIndex((c) => c.type === 'timestamp');
      if (tsIndex === -1) {
        return null;
      }

      const rows = store.sortedRows();
      const baseData: TabularExportData = {
        headers: cols.map((c) => c.label),
        keys: cols.map((c) => c.key),
        rows: rows.map((row) =>
          cols.map((col, idx) => {
            const raw = row[col.key];
            if (idx === tsIndex && typeof raw === 'number') {
              return secondsToMs(raw);
            }
            return raw ?? '';
          }),
        ),
      };

      return expandDetailedTimestampColumns(baseData, tsIndex, (timestampMs) =>
        formatTimestampMs(timestampMs, locale, 'datetime'),
      );
    },
  })),
);
