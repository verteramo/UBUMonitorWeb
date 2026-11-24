/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LiveAnnouncer } from '@angular/cdk/a11y';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTable, MatTableDataSource, MatTableModule } from '@angular/material/table';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';
import { TabularColumn, TabularDataset } from '../../data/data.types';

const FALLBACK_COLUMN_WIDTH = 130;
const MIN_COLUMN_WIDTH = 76;
const HEADER_CHROME_WIDTH = 56;
const CELL_CHROME_WIDTH = 32;
const MAX_DISTINCT_FOR_SUGGESTIONS = 150;

/**
 * Column metadata extending {@link TabularColumn} with table interaction flags.
 */
export type TableColumn = TabularColumn & {
  filterable?: boolean;
  autocomplete?: boolean;
  sticky?: boolean;
};

/**
 * Generic key-value record representing a row in {@link DataTableComponent}.
 */
export type TableRow = Record<string, unknown>;

/**
 * High-density data table supporting dual sticky headers (sort + per-column filters),
 * pinned sticky columns, drag-and-drop column reordering, pointer-based resizing,
 * DOM row recycling (`recycleRows`), and client-side pagination.
 */
@Component({
  selector: 'app-table-chart',
  imports: [
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatIconModule,
    CdkDropList,
    CdkDrag,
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
  private readonly injector = inject(Injector);
  private readonly liveAnnouncer = inject(LiveAnnouncer);

  readonly dataset = input<TabularDataset>({ columns: [], rows: [] });
  readonly emptyMessage = input<string>(
    $localize`There are no records available for this selection.`,
  );
  readonly emptyIcon = input<string>('filter_list_off');
  readonly pageSizeOptions = input<readonly number[]>([25, 50, 100, 250]);
  readonly initialPageSize = input<number>(50);

  private readonly tableContainer = viewChild<ElementRef<HTMLDivElement>>('tableContainer');
  private readonly tableElement = viewChild<ElementRef<HTMLTableElement>>('tableEl');
  private readonly matTable = viewChild(MatTable);
  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);
  private readonly filterAutocompletes = viewChildren(AutocompleteDirective);

  protected readonly dataSource = new MatTableDataSource<TableRow>([]);
  private readonly containerWidth = signal<number>(0);
  private readonly hasLockedInitialWidths = signal<boolean>(false);
  protected readonly lockedWidths = signal<Record<string, number>>({});
  protected readonly customWidths = signal<Record<string, number>>({});
  protected readonly resizingColumnKey = signal<string | null>(null);
  protected readonly columnFilters = signal<Record<string, string>>({});
  protected readonly columnOrder = signal<string[]>([]);

  /**
   * Resolves the ordered list of columns, keeping pinned sticky columns anchored at the start
   * so horizontal sticky offsets never overlap draggable columns.
   */
  protected readonly orderedColumns = computed<readonly TableColumn[]>(() => {
    const cols = this.dataset().columns as readonly TableColumn[];
    const order = this.columnOrder();

    let resolved: TableColumn[];
    if (order.length === 0) {
      resolved = [...cols];
    } else {
      const byKey = new Map<string, TableColumn>(cols.map((col) => [col.key, col]));
      resolved = order
        .map((key) => byKey.get(key))
        .filter((col): col is TableColumn => col !== undefined);

      for (const col of cols) {
        if (!order.includes(col.key)) {
          resolved.push(col);
        }
      }
    }

    const stickyCols = resolved.filter((col) => this.isColumnSticky(col));
    const regularCols = resolved.filter((col) => !this.isColumnSticky(col));
    return [...stickyCols, ...regularCols];
  });

  /** Number of leading sticky columns anchored on the left edge. */
  private readonly stickyColumnCount = computed(
    () => this.orderedColumns().filter((col) => this.isColumnSticky(col)).length,
  );

  /** Prevents CDK drag-and-drop from displacing pinned sticky columns during drag hover. */
  protected readonly canSortColumnAt = (index: number): boolean =>
    index >= this.stickyColumnCount();

  /** Ordered primary column keys rendered in the main header and data rows. */
  protected readonly displayedColumns = computed(() => this.orderedColumns().map((col) => col.key));

  /** Ordered secondary column keys rendered in the per-column filter header row. */
  protected readonly filterColumnIds = computed(() =>
    this.orderedColumns().map((col) => `${col.key}__filter`),
  );

  /** Serialized active column filters consumed by `MatTableDataSource.filter`. */
  private readonly serializedFilters = computed<string>(() => {
    const activeFilters: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.columnFilters())) {
      const trimmed = value.trim().toLowerCase();
      if (trimmed.length > 0) {
        activeFilters[key] = trimmed;
      }
    }
    return Object.keys(activeFilters).length > 0 ? JSON.stringify(activeFilters) : '';
  });

  /** Sorted distinct cell values per column used to populate filter autocomplete suggestions. */
  protected readonly columnDistinctValues = computed<Record<string, readonly string[]>>(() => {
    const rows = this.dataset().rows;
    const cols = this.orderedColumns();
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

      map[col.key] = exceeded
        ? []
        : [...unique].sort((a, b) =>
            a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
          );
    }

    return map;
  });

  /** Final pixel width per column after applying user overrides and distributing spare container space. */
  protected readonly resolvedColumnWidths = computed<Record<string, number>>(() => {
    const overrides = this.customWidths();
    const locked = this.lockedWidths();
    const cols = this.orderedColumns();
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

  /** Total rendered width of the table in pixels. */
  protected readonly totalTableWidth = computed(() => {
    const widths = this.resolvedColumnWidths();
    return this.orderedColumns().reduce((sum, col) => sum + widths[col.key], 0);
  });

  constructor() {
    this.dataSource.filterPredicate = (row: TableRow, filterJson: string): boolean => {
      const filters = JSON.parse(filterJson) as Record<string, string>;
      return Object.entries(filters).every(([key, term]) =>
        this.formatCell(row[key]).toLowerCase().includes(term),
      );
    };

    this.dataSource.sortingDataAccessor = (
      row: TableRow,
      sortHeaderId: string,
    ): string | number => {
      const val = row[sortHeaderId];
      if (typeof val === 'number') {
        return val;
      }
      return val == null ? '' : String(val).toLowerCase();
    };

    effect(() => {
      const paginator = this.paginator();
      if (paginator) {
        this.dataSource.paginator = paginator;
      }
    });

    effect(() => {
      const sort = this.sort();
      if (sort) {
        this.dataSource.sort = sort;
      }
    });

    effect(() => {
      this.dataSource.data = [...this.dataset().rows];
      this.dataSource.paginator?.firstPage();
    });

    effect(() => {
      this.dataSource.filter = this.serializedFilters();
      this.dataSource.paginator?.firstPage();
    });

    effect(() => {
      const cols = this.dataset().columns;
      this.columnOrder.set(cols.map((c) => c.key));
      this.hasLockedInitialWidths.set(false);
      this.lockedWidths.set({});
      this.customWidths.set({});
    });

    effect(() => {
      const table = this.matTable();
      this.orderedColumns();
      this.resolvedColumnWidths();

      if (!table) {
        return;
      }

      afterNextRender(
        () => {
          table.updateStickyHeaderRowStyles();
          table.updateStickyColumnStyles();
        },
        { injector: this.injector },
      );
    });

    effect((onCleanup) => {
      const container = this.tableContainer()?.nativeElement;
      if (!container) {
        return;
      }

      const observer = new ResizeObserver((entries) => {
        this.containerWidth.set(Math.floor(entries[0]?.contentRect.width ?? 0));
      });

      observer.observe(container);
      onCleanup(() => observer.disconnect());
    });

    effect(() => {
      if (this.hasLockedInitialWidths()) {
        return;
      }

      const rows = this.dataset().rows;
      const cols = this.dataset().columns as readonly TableColumn[];
      const tableEl = this.tableElement()?.nativeElement;

      if (rows.length === 0 || cols.length === 0 || !tableEl) {
        return;
      }

      const visibleSample = rows.slice(0, this.initialPageSize());
      this.lockedWidths.set(this.measureInitialWidths(cols, visibleSample, tableEl));
      this.hasLockedInitialWidths.set(true);
    });
  }

  /**
   * Determines whether a column is pinned horizontally (`sticky: true` or `'participant'` key).
   *
   * @param column Column definition to evaluate.
   * @returns `true` when the column should remain sticky on horizontal scroll.
   */
  protected isColumnSticky(column: TableColumn): boolean {
    return column.sticky === true || column.key === 'participant';
  }

  /**
   * Announces sort state updates to screen readers.
   *
   * @param sortState Current active sort column and direction.
   */
  protected onSortChange(sortState: Sort): void {
    const message = sortState.direction
      ? $localize`Sorted ${sortState.direction}ending`
      : $localize`Sorting cleared`;
    void this.liveAnnouncer.announce(message);
  }

  /**
   * Reorders non-sticky columns when dropped via drag and drop.
   *
   * @param event CDK horizontal drop event.
   */
  protected onColumnDrop(event: CdkDragDrop<string[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const stickyCount = this.stickyColumnCount();
    if (event.previousIndex < stickyCount || event.currentIndex < stickyCount) {
      return;
    }

    const keys = this.orderedColumns().map((col) => col.key);
    moveItemInArray(keys, event.previousIndex, event.currentIndex);
    this.columnOrder.set(keys);
  }

  /**
   * Initiates pointer capture to resize a column horizontally.
   *
   * @param event Pointer down event on the column resize handle.
   * @param column Target column being resized.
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
      const nextWidth = Math.max(minWidth, Math.round(startWidth + (moveEvent.clientX - startX)));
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
   * Resets a column's custom width override back to its measured/default width.
   *
   * @param event Double-click mouse event on the resize handle.
   * @param column Target column to reset.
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
   * Updates the filter query for a specific column.
   *
   * @param key Column identifier.
   * @param value Raw filter input text.
   */
  protected onColumnFilterInput(key: string, value: string): void {
    this.columnFilters.update((current) => ({ ...current, [key]: value }));
  }

  /**
   * Clears the active filter input for a specific column.
   *
   * @param key Column identifier.
   */
  protected onClearColumnFilter(key: string): void {
    this.onColumnFilterInput(key, '');
  }

  /**
   * Closes any open filter autocomplete panels while scrolling the table viewport.
   */
  protected onTableScroll(): void {
    this.closeAllAutocompletes();
  }

  /**
   * Formats a raw cell value for display, falling back to `'-'` for empty values.
   *
   * @param value Raw cell value.
   * @returns Formatted display string.
   */
  protected formatCell(value: unknown): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    return String(value);
  }

  private closeAllAutocompletes(): void {
    for (const auto of this.filterAutocompletes()) {
      auto.close();
    }
  }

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
        const width =
          Math.ceil(measureText(this.formatCell(row[col.key]), cellFont)) + CELL_CHROME_WIDTH;
        if (width > maxCellWidth) {
          maxCellWidth = width;
        }
      }

      result[col.key] = Math.max(col.minWidth ?? MIN_COLUMN_WIDTH, headerWidth, maxCellWidth);
    }

    return result;
  }
}
