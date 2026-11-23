/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MenuComponent } from '@shared/components/menu.component';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';

/** Fallback width in pixels before initial data measurement completes. */
const FALLBACK_COLUMN_WIDTH = 130;

/** Minimum allowed column width in pixels during user resizing. */
const MIN_COLUMN_WIDTH = 76;

/** Horizontal padding + sort arrow + resize handle allowance for header cells (px). */
const HEADER_CHROME_WIDTH = 56;

/** Horizontal padding + safety margin for data cells (px). */
const CELL_CHROME_WIDTH = 32;

/** Maximum distinct values allowed before skipping autocomplete suggestions on a column. */
const MAX_DISTINCT_FOR_SUGGESTIONS = 150;

/**
 * Column definition for {@link DataTableComponent}.
 */
export interface TableColumn {
  /** Property key on each row object. */
  key: string;
  /** Localized display header label. */
  label: string;
  /** Optional explicit fixed width in pixels (skips auto-fit measurement). */
  width?: number;
  /** Optional minimum width in pixels when auto-fitted or resized by the user. */
  minWidth?: number;
  /** Whether a column text filter input is rendered (defaults to `true`). */
  filterable?: boolean;
  /** Whether predictive value suggestions are enabled for this column (defaults to `true`). */
  autocomplete?: boolean;
}

/**
 * Generic row record accepted by {@link DataTableComponent}.
 */
export type TableRow = Record<string, unknown>;

/**
 * Compact tabular visualization component with one-time content-fitted initial widths,
 * responsive full-width expansion on wide viewports, user drag-resizing, per-column text
 * filtering with predictive suggestions, sorting, and compact pagination.
 */
@Component({
  selector: 'app-table-chart',
  standalone: true,
  imports: [
    MatTableModule,
    MatSortModule,
    MatMenuModule,
    MatIconModule,
    MenuComponent,
    AutocompleteDirective,
  ],
  host: {
    '[class.is-resizing]': 'resizingColumnKey() !== null',
  },
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableComponent {
  /** Projected row items to render. */
  readonly data = input<readonly TableRow[]>([]);

  /** Ordered column definitions for the table. */
  readonly columns = input<readonly TableColumn[]>([]);

  /** Localized message displayed when no rows are available. */
  readonly emptyMessage = input<string>(
    $localize`There are no records available for this selection.`,
  );

  /** Material icon name rendered above the empty message. */
  readonly emptyIcon = input<string>('filter_list_off');

  /** Available page size options in the paginator. */
  readonly pageSizeOptions = input<readonly number[]>([25, 50, 100, 250]);

  /** Initial number of rows per page. */
  readonly initialPageSize = input<number>(50);

  private readonly tableContainer = viewChild<ElementRef<HTMLDivElement>>('tableContainer');
  private readonly tableElement = viewChild<ElementRef<HTMLTableElement>>('tableEl');
  private readonly filterAutocompletes = viewChildren(AutocompleteDirective);

  /** Observed inner width of the scroll container in pixels. */
  private readonly containerWidth = signal<number>(0);

  /** Whether initial content-fitted column widths have already been computed and locked. */
  private readonly hasLockedInitialWidths = signal<boolean>(false);

  /** One-time initial pixel widths locked for the lifetime of the column set. */
  protected readonly lockedWidths = signal<Record<string, number>>({});

  /** User-adjusted column widths via header drag handles (always take priority). */
  protected readonly customWidths = signal<Record<string, number>>({});

  protected readonly resizingColumnKey = signal<string | null>(null);
  protected readonly columnFilters = signal<Record<string, string>>({});
  protected readonly sortState = signal<Sort>({ active: '', direction: '' });
  protected readonly pageIndex = signal<number>(0);
  protected readonly pageSize = signal<number>(this.initialPageSize());

  protected readonly displayedColumns = computed(() => this.columns().map((col) => col.key));

  protected readonly filterColumnIds = computed(() =>
    this.columns().map((col) => `${col.key}__filter`),
  );

  /** Precomputed distinct formatted values per column for fast predictive suggestions. */
  protected readonly columnDistinctValues = computed<Record<string, readonly string[]>>(() => {
    const rows = this.data();
    const cols = this.columns();
    const map: Record<string, readonly string[]> = {};

    for (const col of cols) {
      if (col.filterable === false || col.autocomplete === false) {
        map[col.key] = [];
        continue;
      }

      const unique = new Set<string>();
      let exceeded = false;

      for (const row of rows) {
        const formatted = this.formatCell(row[col.key]);
        if (formatted === '-') {
          continue;
        }
        unique.add(formatted);
        if (unique.size > MAX_DISTINCT_FOR_SUGGESTIONS) {
          exceeded = true;
          break;
        }
      }

      if (exceeded) {
        map[col.key] = [];
        continue;
      }

      map[col.key] = [...unique].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
      );
    }

    return map;
  });

  /**
   * Effective pixel width per column.
   *
   * Resolves base widths in priority order (`customWidths` → `column.width` →
   * `lockedWidths` → `column.minWidth` → `FALLBACK_COLUMN_WIDTH`) and proportionally
   * distributes any remaining container width so the table fills the full viewport
   * without introducing horizontal overflow.
   */
  protected readonly resolvedColumnWidths = computed<Record<string, number>>(() => {
    const overrides = this.customWidths();
    const locked = this.lockedWidths();
    const cols = this.columns();
    const baseWidths: Record<string, number> = {};

    for (const col of cols) {
      baseWidths[col.key] =
        overrides[col.key] ?? col.width ?? locked[col.key] ?? col.minWidth ?? FALLBACK_COLUMN_WIDTH;
    }

    const baseTotal = cols.reduce((sum, col) => sum + baseWidths[col.key], 0);
    const availableWidth = this.containerWidth();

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

  /** Exact total table width equal to the sum of all resolved column widths. */
  protected readonly totalTableWidth = computed(() => {
    const widths = this.resolvedColumnWidths();
    return this.columns().reduce((sum, col) => sum + widths[col.key], 0);
  });

  protected readonly filteredData = computed(() => {
    const rows = this.data();
    const activeFilters = Object.entries(this.columnFilters()).filter(
      ([, value]) => value.trim().length > 0,
    );

    if (activeFilters.length === 0) {
      return rows;
    }

    const normalizedFilters = activeFilters.map(
      ([key, value]) => [key, value.trim().toLowerCase()] as const,
    );

    return rows.filter((row) =>
      normalizedFilters.every(([key, term]) =>
        this.formatCell(row[key]).toLowerCase().includes(term),
      ),
    );
  });

  protected readonly sortedData = computed(() => {
    const rows = [...this.filteredData()];
    const { active, direction } = this.sortState();

    if (!active || !direction) {
      return rows;
    }

    const factor = direction === 'asc' ? 1 : -1;

    return rows.sort((a, b) => {
      const valueA = a[active];
      const valueB = b[active];

      if (valueA == null && valueB == null) return 0;
      if (valueA == null) return 1 * factor;
      if (valueB == null) return -1 * factor;

      if (typeof valueA === 'number' && typeof valueB === 'number') {
        return (valueA - valueB) * factor;
      }

      return (
        String(valueA).localeCompare(String(valueB), undefined, {
          numeric: true,
          sensitivity: 'base',
        }) * factor
      );
    });
  });

  protected readonly totalItems = computed(() => this.sortedData().length);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / this.pageSize())),
  );

  protected readonly canGoPrevious = computed(() => this.pageIndex() > 0);

  protected readonly canGoNext = computed(
    () => (this.pageIndex() + 1) * this.pageSize() < this.totalItems(),
  );

  protected readonly rangeLabel = computed(() => {
    const total = this.totalItems();
    if (total === 0) {
      return $localize`0 of 0`;
    }
    const start = this.pageIndex() * this.pageSize() + 1;
    const end = Math.min((this.pageIndex() + 1) * this.pageSize(), total);
    return $localize`${start} – ${end} of ${total}`;
  });

  protected readonly pagedData = computed(() => {
    const rows = this.sortedData();
    const start = this.pageIndex() * this.pageSize();
    return rows.slice(start, start + this.pageSize());
  });

  constructor() {
    effect(() => {
      this.pageSize.set(this.initialPageSize());
    });

    effect(() => {
      this.data();
      this.pageIndex.set(0);
    });

    effect(() => {
      this.columns();
      this.hasLockedInitialWidths.set(false);
      this.lockedWidths.set({});
      this.customWidths.set({});
    });

    effect((onCleanup) => {
      const container = this.tableContainer()?.nativeElement;
      if (!container) {
        return;
      }

      const observer = new ResizeObserver((entries) => {
        const width = Math.floor(entries[0]?.contentRect.width ?? 0);
        this.containerWidth.set(width);
      });

      observer.observe(container);
      onCleanup(() => observer.disconnect());
    });

    effect(() => {
      if (this.hasLockedInitialWidths()) {
        return;
      }

      const rows = this.data();
      const cols = this.columns();
      const tableEl = this.tableElement()?.nativeElement;

      if (rows.length === 0 || cols.length === 0 || !tableEl) {
        return;
      }

      const visibleSample = rows.slice(0, this.initialPageSize());
      const measured = this.measureInitialWidths(cols, visibleSample, tableEl);

      this.lockedWidths.set(measured);
      this.hasLockedInitialWidths.set(true);
    });
  }

  /**
   * Starts interactive pointer-based column resizing.
   *
   * @param event Pointer down event on the resize handle.
   * @param column Target column definition.
   */
  protected onResizeStart(event: PointerEvent, column: TableColumn): void {
    event.preventDefault();
    event.stopPropagation();
    this.closeAllAutocompletes();

    const handle = event.currentTarget as HTMLElement | null;
    const startX = event.clientX;
    const startWidth = this.resolvedColumnWidths()[column.key];
    const minWidth = column.minWidth ?? MIN_COLUMN_WIDTH;

    this.resizingColumnKey.set(column.key);
    handle?.setPointerCapture(event.pointerId);

    const onPointerMove = (moveEvent: PointerEvent): void => {
      const delta = moveEvent.clientX - startX;
      const nextWidth = Math.max(minWidth, Math.round(startWidth + delta));
      this.customWidths.update((current) => ({ ...current, [column.key]: nextWidth }));
    };

    const onPointerEnd = (): void => {
      this.resizingColumnKey.set(null);
      handle?.removeEventListener('pointermove', onPointerMove);
      handle?.removeEventListener('pointerup', onPointerEnd);
      handle?.removeEventListener('pointercancel', onPointerEnd);
    };

    handle?.addEventListener('pointermove', onPointerMove);
    handle?.addEventListener('pointerup', onPointerEnd);
    handle?.addEventListener('pointercancel', onPointerEnd);
  }

  /**
   * Resets a column's manual width back to its initial locked width.
   *
   * @param event Mouse double-click event.
   * @param column Target column definition.
   */
  protected onResizeReset(event: MouseEvent, column: TableColumn): void {
    event.preventDefault();
    event.stopPropagation();

    this.customWidths.update((current) => {
      const next = { ...current };
      delete next[column.key];
      return next;
    });
  }

  /**
   * Updates the text filter for a specific column and resets pagination to page 0.
   *
   * @param key Column property key.
   * @param value Raw text entered by the user.
   */
  protected onColumnFilterInput(key: string, value: string): void {
    this.columnFilters.update((current) => ({ ...current, [key]: value }));
    this.pageIndex.set(0);
  }

  /**
   * Clears the active text filter for a specific column.
   *
   * @param key Column property key.
   */
  protected onClearColumnFilter(key: string): void {
    this.onColumnFilterInput(key, '');
  }

  /**
   * Closes any open filter autocomplete popup when the table scroll container moves.
   */
  protected onTableScroll(): void {
    this.closeAllAutocompletes();
  }

  /**
   * Updates active sort column and direction, resetting pagination to page 0.
   *
   * @param sort Sort state emitted by `MatSort`.
   */
  protected onSortChange(sort: Sort): void {
    this.sortState.set(sort);
    this.pageIndex.set(0);
  }

  /**
   * Updates the page size and resets pagination to the first page without altering column widths.
   *
   * @param size Selected number of rows per page.
   */
  protected onSelectPageSize(size: number): void {
    if (this.pageSize() !== size) {
      this.pageSize.set(size);
      this.pageIndex.set(0);
    }
  }

  /** Navigates to the first page. */
  protected onFirstPage(): void {
    this.pageIndex.set(0);
  }

  /** Navigates to the previous page. */
  protected onPreviousPage(): void {
    this.pageIndex.update((index) => Math.max(0, index - 1));
  }

  /** Navigates to the next page. */
  protected onNextPage(): void {
    this.pageIndex.update((index) => Math.min(this.totalPages() - 1, index + 1));
  }

  /** Navigates to the last page. */
  protected onLastPage(): void {
    this.pageIndex.set(this.totalPages() - 1);
  }

  /**
   * Formats cell values safely for display and tooltip attributes.
   *
   * @param value Raw cell value.
   * @returns Human-readable string representation.
   */
  protected formatCell(value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    return String(value);
  }

  /** Closes all active filter autocomplete overlays. */
  private closeAllAutocompletes(): void {
    for (const auto of this.filterAutocompletes()) {
      auto.close();
    }
  }

  /**
   * Computes minimum pixel widths required to fit header labels and visible row values
   * without truncation, honoring explicit `column.width` overrides.
   *
   * @param cols Column definitions.
   * @param sampleRows Initially visible row slice.
   * @param tableEl Rendered table element used to resolve the active font family.
   * @returns Map of column key to locked pixel width.
   */
  private measureInitialWidths(
    cols: readonly TableColumn[],
    sampleRows: readonly TableRow[],
    tableEl: HTMLTableElement,
  ): Record<string, number> {
    const fontFamily = getComputedStyle(tableEl).fontFamily || 'sans-serif';
    const ctx = document.createElement('canvas').getContext('2d');
    const measureText = (text: string, font: string): number => {
      if (!ctx) {
        return text.length * 7;
      }
      ctx.font = font;
      return ctx.measureText(text).width;
    };

    const headerFont = `600 10.5px ${fontFamily}`;
    const cellFont = `400 11.5px ${fontFamily}`;
    const result: Record<string, number> = {};

    for (const col of cols) {
      if (col.width !== undefined) {
        result[col.key] = col.width;
        continue;
      }

      const headerWidth =
        Math.ceil(measureText(col.label.toUpperCase(), headerFont)) + HEADER_CHROME_WIDTH;

      let maxCellWidth = 0;
      for (const row of sampleRows) {
        const text = this.formatCell(row[col.key]);
        const width = Math.ceil(measureText(text, cellFont)) + CELL_CHROME_WIDTH;
        if (width > maxCellWidth) {
          maxCellWidth = width;
        }
      }

      result[col.key] = Math.max(col.minWidth ?? MIN_COLUMN_WIDTH, headerWidth, maxCellWidth);
    }

    return result;
  }
}
