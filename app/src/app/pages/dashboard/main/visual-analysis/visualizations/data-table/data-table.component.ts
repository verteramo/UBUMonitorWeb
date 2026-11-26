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
  effect,
  inject,
  input,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTable, MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UnixTimestampPipe } from '@core/pipes/unix-timestamp.pipe';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';
import {
  CELL_CHROME_WIDTH,
  DataTableStore,
  HEADER_CHAR_FALLBACK_WIDTH,
  HEADER_CHROME_WIDTH,
  MIN_COLUMN_WIDTH,
  TableRow,
  TabularColumn,
} from './data-table.store';

/**
 * High-density data table supporting dual sticky headers (sort + per-column filters),
 * interactive pinned sticky columns, drag-and-drop column reordering, pointer-based resizing,
 * locale-aware column formatting, and client-side pagination.
 */
@Component({
  selector: 'app-table-chart',
  imports: [
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatIconModule,
    MatTooltipModule,
    CdkDropList,
    CdkDrag,
    AutocompleteDirective,
    UnixTimestampPipe,
  ],
  providers: [DataTableStore],
  host: {
    '[class.is-resizing]': 'store.resizingColumnKey() !== null',
  },
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableComponent {
  private readonly injector = inject(Injector);
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  protected readonly store = inject(DataTableStore);

  /** Ordered column metadata definitions describing layout, formatting type, pinning, and filtering. */
  readonly columns = input.required<readonly TabularColumn[]>();

  /** Tabular row records rendered by the table. */
  readonly rows = input.required<readonly TableRow[]>();

  /** Message displayed in the empty state when no rows match active filters or selection. */
  readonly emptyMessage = input<string>(
    $localize`There are no records available for this selection.`,
  );

  /** Material icon name displayed above the empty state message. */
  readonly emptyIcon = input<string>('filter_list_off');

  /** Available page size options in the footer paginator. */
  readonly pageSizeOptions = input<readonly number[]>([25, 50, 100, 250]);

  /** Initial number of rows displayed per page. */
  readonly initialPageSize = input<number>(50);

  private readonly tableContainer = viewChild<ElementRef<HTMLDivElement>>('tableContainer');
  private readonly tableElement = viewChild<ElementRef<HTMLTableElement>>('tableEl');
  private readonly matTable = viewChild(MatTable);
  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);
  private readonly filterAutocompletes = viewChildren(AutocompleteDirective);

  /** Material table data source managing client-side sorting, filtering, and pagination. */
  protected readonly dataSource = new MatTableDataSource<TableRow>([]);

  /** Localized accessible label for pinning a column. */
  protected readonly pinColumnAriaLabel = $localize`Pin column`;

  /** Localized accessible label for unpinning a column. */
  protected readonly unpinColumnAriaLabel = $localize`Unpin column`;

  /** Prevents CDK drag-and-drop from displacing pinned sticky columns during drag hover. */
  protected readonly canSortColumnAt = (index: number): boolean =>
    index >= this.store.stickyColumnCount();

  constructor() {
    this.dataSource.filterPredicate = (row: TableRow, filterJson: string): boolean => {
      const filters = JSON.parse(filterJson) as Record<string, string>;
      const columnsByKey = new Map(this.columns().map((col) => [col.key, col]));
      return Object.entries(filters).every(([key, term]) =>
        this.store.formatCell(row[key], columnsByKey.get(key)).toLowerCase().includes(term),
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
      const currentRows = this.rows();
      this.store.setRows(currentRows);
      this.dataSource.data = [...currentRows];
      this.dataSource.paginator?.firstPage();
    });

    effect(() => {
      this.dataSource.filter = this.store.serializedFilters();
      this.dataSource.paginator?.firstPage();
    });

    effect(() => {
      this.store.resetSchema(this.columns());
    });

    effect(() => {
      const table = this.matTable();
      this.store.orderedColumns();
      this.store.resolvedColumnWidths();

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
        this.store.setContainerWidth(Math.floor(entries[0]?.contentRect.width ?? 0));
      });

      observer.observe(container);
      onCleanup(() => observer.disconnect());
    });

    effect(() => {
      if (this.store.hasLockedInitialWidths()) {
        return;
      }

      const currentRows = this.rows();
      const cols = this.columns();
      const tableEl = this.tableElement()?.nativeElement;

      if (currentRows.length === 0 || cols.length === 0 || !tableEl) {
        return;
      }

      const visibleSample = currentRows.slice(0, this.initialPageSize());
      const { headerWidths, initialWidths } = this.measureColumnWidths(
        cols,
        visibleSample,
        tableEl,
      );
      this.store.lockInitialWidths(headerWidths, initialWidths);
    });
  }

  /**
   * Toggles the pinned (`sticky`) state of a column without triggering header sort.
   *
   * @param event Click event from the header pin button.
   * @param column Target column to pin or unpin.
   */
  protected onToggleColumnSticky(event: MouseEvent, column: TabularColumn): void {
    event.stopPropagation();
    this.store.toggleColumnSticky(column.key, column.sticky === true);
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

    const stickyCount = this.store.stickyColumnCount();
    if (event.previousIndex < stickyCount || event.currentIndex < stickyCount) {
      return;
    }

    const keys = this.store.orderedColumns().map((col) => col.key);
    moveItemInArray(keys, event.previousIndex, event.currentIndex);
    this.store.setColumnOrder(keys);
  }

  /**
   * Initiates pointer capture to resize a column horizontally while respecting its header floor.
   *
   * @param event Pointer down event on the column resize handle.
   * @param column Target column being resized.
   */
  protected onResizeStart(event: PointerEvent, column: TabularColumn): void {
    event.preventDefault();
    event.stopPropagation();
    this.closeAllAutocompletes();

    const handle = event.currentTarget as HTMLElement | null;
    const startX = event.clientX;
    const startWidth = this.store.resolvedColumnWidths()[column.key];
    const minWidth = Math.max(
      MIN_COLUMN_WIDTH,
      column.minWidth ?? 0,
      this.store.headerMinWidths()[column.key] ?? 0,
    );

    this.store.setResizingColumnKey(column.key);
    handle?.setPointerCapture(event.pointerId);

    const onPointerMove = (moveEvent: PointerEvent): void => {
      const nextWidth = Math.max(minWidth, Math.round(startWidth + (moveEvent.clientX - startX)));
      this.store.setCustomWidth(column.key, nextWidth);
    };

    const onPointerEnd = (): void => {
      this.store.setResizingColumnKey(null);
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
  protected onResizeReset(event: MouseEvent, column: TabularColumn): void {
    event.preventDefault();
    event.stopPropagation();
    this.store.resetCustomWidth(column.key);
  }

  /**
   * Updates the filter query for a specific column.
   *
   * @param key Column identifier.
   * @param value Raw filter input text.
   */
  protected onColumnFilterInput(key: string, value: string): void {
    this.store.setColumnFilter(key, value);
  }

  /**
   * Clears the active filter input for a specific column.
   *
   * @param key Column identifier.
   */
  protected onClearColumnFilter(key: string): void {
    this.store.setColumnFilter(key, '');
  }

  /**
   * Closes any open filter autocomplete panels while scrolling the table viewport.
   */
  protected onTableScroll(): void {
    this.closeAllAutocompletes();
  }

  private closeAllAutocompletes(): void {
    for (const auto of this.filterAutocompletes()) {
      auto.close();
    }
  }

  /**
   * Measures minimum header widths (label + letter-spacing + pin + sort arrow) and initial column widths
   * against a sample of formatted cell values using an offscreen DOM probe and 2D canvas context.
   *
   * @param cols Column metadata definitions.
   * @param sampleRows Sample rows used to estimate formatted cell content widths.
   * @param tableEl Rendered table element used to resolve computed styles.
   * @returns Computed header minimum widths and initial locked widths keyed by column identifier.
   */
  private measureColumnWidths(
    cols: readonly TabularColumn[],
    sampleRows: readonly TableRow[],
    tableEl: HTMLTableElement,
  ): { headerWidths: Record<string, number>; initialWidths: Record<string, number> } {
    const computedStyle = getComputedStyle(tableEl);
    const fontFamily = computedStyle.fontFamily || 'sans-serif';
    const ctx = document.createElement('canvas').getContext('2d');
    const measureCanvasText = (text: string, font: string): number => {
      if (!ctx) {
        return text.length * 7;
      }
      ctx.font = font;
      return ctx.measureText(text).width;
    };

    const probe = document.createElement('span');
    probe.style.position = 'fixed';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.whiteSpace = 'nowrap';
    probe.style.fontFamily = fontFamily;
    probe.style.fontSize = '10.5px';
    probe.style.fontWeight = '600';
    probe.style.letterSpacing = '0.04em';
    probe.style.textTransform = 'uppercase';
    tableEl.appendChild(probe);

    const cellFont = `400 11.5px ${fontFamily}`;
    const headerWidths: Record<string, number> = {};
    const initialWidths: Record<string, number> = {};

    try {
      for (const col of cols) {
        probe.textContent = col.label;
        const domLabelWidth = Math.ceil(probe.getBoundingClientRect().width);
        const charFloorWidth = Math.ceil(col.label.length * HEADER_CHAR_FALLBACK_WIDTH);
        const labelWidth = Math.max(domLabelWidth, charFloorWidth);

        const minHeaderWidth = Math.max(
          MIN_COLUMN_WIDTH,
          col.minWidth ?? 0,
          Math.ceil(labelWidth * 1.1) + HEADER_CHROME_WIDTH,
        );
        headerWidths[col.key] = minHeaderWidth;

        if (col.width !== undefined) {
          initialWidths[col.key] = Math.max(minHeaderWidth, col.width);
          continue;
        }

        let maxCellWidth = 0;
        for (const row of sampleRows) {
          const width =
            Math.ceil(measureCanvasText(this.store.formatCell(row[col.key], col), cellFont)) +
            CELL_CHROME_WIDTH;
          if (width > maxCellWidth) {
            maxCellWidth = width;
          }
        }

        initialWidths[col.key] = Math.max(minHeaderWidth, maxCellWidth);
      }
    } finally {
      probe.remove();
    }

    return { headerWidths, initialWidths };
  }
}
