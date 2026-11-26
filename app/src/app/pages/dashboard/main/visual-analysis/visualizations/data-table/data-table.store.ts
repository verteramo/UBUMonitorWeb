/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LOCALE_ID, computed, inject } from '@angular/core';
import { formatUnixTimestamp } from '@core/pipes/unix-timestamp.pipe';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';

/** Default pixel width applied when a column has no explicit, measured, or minimum width. */
export const FALLBACK_COLUMN_WIDTH = 130;

/** Absolute minimum pixel width allowed for any column. */
export const MIN_COLUMN_WIDTH = 76;

/** Horizontal pixel chrome reserved in header cells for padding (24px), pin button + gap (22px), sort arrow (24px), and buffer. */
export const HEADER_CHROME_WIDTH = 104;

/** Conservative per-character width (in pixels) for uppercase 600-weight headers with `0.04em` letter-spacing. */
export const HEADER_CHAR_FALLBACK_WIDTH = 8.5;

/** Horizontal pixel chrome reserved in data cells for padding and borders. */
export const CELL_CHROME_WIDTH = 32;

/** Maximum number of unique values indexed per column for filter autocomplete suggestions. */
const MAX_DISTINCT_FOR_SUGGESTIONS = 150;

/** Supported value formatting types for tabular columns. */
export type TabularColumnType = 'text' | 'unix-timestamp';

/**
 * Column metadata defining layout, pinning, filtering, and autocomplete behavior
 * for tabular projections and {@link DataTableComponent}.
 */
export type TabularColumn = {
  key: string;
  label: string;
  type?: TabularColumnType;
  width?: number;
  minWidth?: number;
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
  headerMinWidths: Record<string, number>;
  lockedWidths: Record<string, number>;
  customWidths: Record<string, number>;
  stickyOverrides: Record<string, boolean>;
  resizingColumnKey: string | null;
  columnFilters: Record<string, string>;
  columnOrder: string[];
};

const initialState: DataTableState = {
  columns: [],
  rows: [],
  containerWidth: 0,
  hasLockedInitialWidths: false,
  headerMinWidths: {},
  lockedWidths: {},
  customWidths: {},
  stickyOverrides: {},
  resizingColumnKey: null,
  columnFilters: {},
  columnOrder: [],
};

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
  column?: Pick<TabularColumn, 'type'>,
  locale: string = 'en',
): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  if (column?.type === 'unix-timestamp') {
    const timestamp = typeof value === 'number' || typeof value === 'string' ? value : Number.NaN;
    return formatUnixTimestamp(timestamp, locale);
  }

  return String(value);
}

/**
 * Component-scoped NgRx SignalStore managing column ordering, interactive pinning,
 * width distribution, locale-aware cell formatting, and per-column filtering for {@link DataTableComponent}.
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

    /** Serialized active column filters consumed by `MatTableDataSource.filter`. */
    const serializedFilters = computed<string>(() => {
      const activeFilters: Record<string, string> = {};
      for (const [key, value] of Object.entries(store.columnFilters())) {
        const trimmed = value.trim().toLowerCase();
        if (trimmed.length > 0) {
          activeFilters[key] = trimmed;
        }
      }
      return Object.keys(activeFilters).length > 0 ? JSON.stringify(activeFilters) : '';
    });

    /** Sorted distinct formatted cell values per column used to populate filter autocomplete suggestions. */
    const columnDistinctValues = computed<Record<string, readonly string[]>>(() => {
      const data = store.rows();
      const cols = orderedColumns();
      const map: Record<string, readonly string[]> = {};

      for (const col of cols) {
        if (col.filterable === false || col.autocomplete === false) {
          map[col.key] = [];
          continue;
        }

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

        map[col.key] = exceeded
          ? []
          : [...unique].sort((a, b) =>
              a.localeCompare(b, locale, { numeric: true, sensitivity: 'base' }),
            );
      }

      return map;
    });

    /** Final pixel width per column after enforcing header floors, user overrides, and spare container space distribution. */
    const resolvedColumnWidths = computed<Record<string, number>>(() => {
      const overrides = store.customWidths();
      const locked = store.lockedWidths();
      const minWidths = store.headerMinWidths();
      const cols = orderedColumns();
      const baseWidths: Record<string, number> = {};

      for (const col of cols) {
        const floor = Math.max(MIN_COLUMN_WIDTH, col.minWidth ?? 0, minWidths[col.key] ?? 0);
        const preferred =
          overrides[col.key] ??
          col.width ??
          locked[col.key] ??
          col.minWidth ??
          FALLBACK_COLUMN_WIDTH;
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

    /** Total rendered width of the table in pixels. */
    const totalTableWidth = computed(() => {
      const widths = resolvedColumnWidths();
      return orderedColumns().reduce((sum, col) => sum + widths[col.key], 0);
    });

    return {
      orderedColumns,
      stickyColumnCount,
      displayedColumns,
      filterColumnIds,
      serializedFilters,
      columnDistinctValues,
      resolvedColumnWidths,
      totalTableWidth,
    };
  }),
  withMethods(({ locale, ...store }) => ({
    /**
     * Replaces the active dataset rows used for autocomplete suggestion extraction.
     *
     * @param rows Incoming table rows.
     */
    setRows(rows: readonly TableRow[]): void {
      patchState(store, { rows });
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
     * Locks the initial measured header minimum widths and sample cell widths for the current schema.
     *
     * @param headerMinWidths Minimum widths per column to accommodate header text and icons.
     * @param lockedWidths Initial measured widths per column.
     */
    lockInitialWidths(
      headerMinWidths: Record<string, number>,
      lockedWidths: Record<string, number>,
    ): void {
      patchState(store, {
        headerMinWidths,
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
      patchState(store, {
        columns,
        columnOrder: columns.map((c) => c.key),
        hasLockedInitialWidths: false,
        headerMinWidths: {},
        lockedWidths: {},
        customWidths: {},
        stickyOverrides: {},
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
     * Updates the active filter query for a specific column.
     *
     * @param key Column identifier.
     * @param value Raw filter input text.
     */
    setColumnFilter(key: string, value: string): void {
      patchState(store, {
        columnFilters: { ...store.columnFilters(), [key]: value },
      });
    },

    /**
     * Formats a raw cell value using the store's active locale and optional column type metadata.
     *
     * @param value Raw cell value.
     * @param column Optional column definition for type-aware formatting.
     * @returns Formatted display string.
     */
    formatCell(value: unknown, column?: Pick<TabularColumn, 'type'>): string {
      return formatTableCell(value, column, locale);
    },
  })),
);
