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
  viewChild,
  viewChildren,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTable, MatTableModule } from '@angular/material/table';
import { PlatformService } from '@core/platform/platform.service';
import { useSnack } from '@shared/composables/snack';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';
import { VisualizationExportHandler } from '@shared/models/visualization-export.model';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';
import {
  STRUCTURED_EXPORT_FILTERS,
  UNIFIED_EXPORT_FILTERS,
  buildExportFilename,
  canvasToImageBlob,
  isImageExtension,
  serializeTabularData,
} from '@shared/utils/export.util';
import { VisToolbarStore } from '../../toolbar/vis-toolbar.store';
import {
  DataTableStore,
  MAX_INITIAL_COLUMN_WIDTH,
  MIN_COLUMN_WIDTH,
  TableRow,
  TabularColumn,
} from './data-table.store';

/** Maximum safe canvas dimension supported across Chromium/WebView2 backends. */
const MAX_CANVAS_DIMENSION = 16_384;

/**
 * High-density data table supporting dual sticky headers (sort + per-column filters),
 * interactive pinned sticky columns, drag-and-drop column reordering, pointer-based resizing,
 * locale-aware column formatting, pre-render client-side pagination, and unified workspace export.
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
    SecondsPipe,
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
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly platform = inject(PlatformService);
  private readonly toolbarStore = inject(VisToolbarStore, { optional: true });
  private readonly snack = useSnack();
  protected readonly store = inject(DataTableStore);

  /** Ordered column metadata definitions describing layout, formatting type, pinning, and filtering. */
  readonly columns = input.required<readonly TabularColumn[]>();

  /** Tabular row records rendered by the table. */
  readonly rows = input.required<readonly TableRow[]>();

  /** Optional lowercase visualization identifier override (inferred from {@link VisToolbarStore} by default). */
  readonly visualization = input<string | null>(null);

  /** Optional course identifier override (inferred from {@link VisToolbarStore} by default). */
  readonly courseId = input<number | string | null>(null);

  /** Message displayed in the empty state when no rows match active filters or selection. */
  readonly emptyMessage = input<string>(
    $localize`:@@dashboard.thereAreNoRecords2:There are no records available for this selection.`,
  );

  /** Material icon name displayed above the empty state message. */
  readonly emptyIcon = input<string>('filter_list_off');

  /** Available page size options in the footer paginator. */
  readonly pageSizeOptions = input<readonly number[]>([25, 50, 100, 250]);

  /** Initial number of rows displayed per page. */
  readonly initialPageSize = input<number>(25);

  private readonly tableContainer = viewChild<ElementRef<HTMLDivElement>>('tableContainer');
  private readonly tableElement = viewChild<ElementRef<HTMLTableElement>>('tableEl');
  private readonly matTable = viewChild(MatTable);
  private readonly filterAutocompletes = viewChildren(AutocompleteDirective);

  /** Localized accessible label for pinning a column. */
  protected readonly pinColumnAriaLabel = $localize`:@@dashboard.pinColumn:Pin column`;

  /** Localized accessible label for unpinning a column. */
  protected readonly unpinColumnAriaLabel = $localize`:@@dashboard.unpinColumn:Unpin column`;

  private columnsByKey = new Map<string, TabularColumn>();

  /** Prevents CDK drag-and-drop from displacing pinned sticky columns during drag hover. */
  protected readonly canSortColumnAt = (index: number): boolean =>
    index >= this.store.stickyColumnCount();

  /** Resolved lowercase visualization identifier used in exported filenames. */
  private readonly resolvedVisualization = computed<string>(
    () => this.visualization() ?? this.toolbarStore?.visualization() ?? 'table',
  );

  /** Resolved Moodle course identifier prefixed to exported filenames. */
  private readonly resolvedCourseId = computed<number | string | null>(
    () => this.courseId() ?? this.toolbarStore?.courseId() ?? null,
  );

  /** Export and clipboard handler registered with the workspace filterbar. */
  private readonly exportHandler = computed<VisualizationExportHandler>(() => {
    const hasTimestampCol = this.store.orderedColumns().some((c) => c.type === 'timestamp');

    return {
      copyImage: async () => {
        const blob = await this.renderTableSnapshotBlob('png');
        await this.platform.copyImageToClipboard(blob);
        this.snack($localize`:@@common.imageCopiedToClipboard:Image copied to clipboard.`);
      },
      exportFile: async () => {
        await this.platform.saveFile({
          suggestedName: buildExportFilename(this.resolvedCourseId(), this.resolvedVisualization()),
          filters: UNIFIED_EXPORT_FILTERS,
          createContent: async (ext) => {
            if (isImageExtension(ext)) {
              return this.renderTableSnapshotBlob(ext);
            }
            return serializeTabularData(this.store.toTabularExportData(), ext);
          },
        });
      },
      ...(hasTimestampCol
        ? {
            exportDetailedFile: async () => {
              const detailed = this.store.toDetailedTabularExportData();
              if (!detailed) return;

              await this.platform.saveFile({
                suggestedName: buildExportFilename(
                  this.resolvedCourseId(),
                  `${this.resolvedVisualization()}_detailed`,
                ),
                filters: STRUCTURED_EXPORT_FILTERS,
                createContent: (ext) => serializeTabularData(detailed, ext),
              });
            },
          }
        : {}),
    };
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.toolbarStore) return;
      const handler = this.exportHandler();
      this.toolbarStore.setExportHandler(handler);
      onCleanup(() => this.toolbarStore?.clearExportHandler(handler));
    });

    effect(() => {
      this.store.setPage(0, this.initialPageSize());
    });

    effect(() => {
      this.store.setRows(this.rows());
    });

    effect(() => {
      const cols = this.columns();
      this.columnsByKey = new Map(cols.map((col) => [col.key, col]));
      this.store.resetSchema(cols);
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
          if (this.store.stickyColumnCount() > 0) {
            table.updateStickyColumnStyles();
          }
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

      afterNextRender(
        () => {
          if (this.store.hasLockedInitialWidths()) {
            return;
          }

          const measuredWidths: Record<string, number> = {};
          const headerCells = tableEl.querySelectorAll<HTMLTableCellElement>(
            'th.column-header-cell[data-column-key]',
          );

          headerCells.forEach((th) => {
            const key = th.dataset['columnKey'];
            if (!key) {
              return;
            }
            const col = this.columnsByKey.get(key);
            const floor = Math.max(MIN_COLUMN_WIDTH, col?.minWidth ?? 0);
            const ceiling = Math.max(floor, col?.maxWidth ?? MAX_INITIAL_COLUMN_WIDTH);
            const naturalWidth = Math.min(ceiling, Math.ceil(th.getBoundingClientRect().width));
            measuredWidths[key] = Math.max(floor, col?.width ?? naturalWidth);
          });

          if (Object.keys(measuredWidths).length > 0) {
            this.store.lockInitialWidths(measuredWidths);
          }
        },
        { injector: this.injector },
      );
    });
  }

  /**
   * Renders a high-DPI raster snapshot of the currently visible table page and column layout
   * onto an offscreen canvas using active Material 3 surface/text theme colors.
   *
   * Clamps the effective device pixel ratio so the canvas stays within browser/WebView
   * texture limits and batches all horizontal gridline strokes into a single path.
   *
   * @param extension Target image file extension (e.g., `'png'`, `'jpeg'`).
   * @returns Promise resolving to the encoded image {@link Blob}.
   */
  private async renderTableSnapshotBlob(extension: string): Promise<Blob> {
    const styles = getComputedStyle(this.hostRef.nativeElement);
    const surfaceBg = styles.backgroundColor || '#ffffff';
    const textColor = styles.color || '#1b1b1f';
    const headerBg =
      styles.getPropertyValue('--app-subbar-surface').trim() || 'rgba(0, 0, 0, 0.04)';
    const borderColor =
      styles.getPropertyValue('--mat-sys-outline-variant').trim() || 'rgba(0, 0, 0, 0.16)';
    const fontFamily = styles.fontFamily || 'sans-serif';

    const cols = this.store.orderedColumns();
    const widths = this.store.resolvedColumnWidths();
    const visibleRows = this.store.pagedRows();

    const colWidths = cols.map((c) => widths[c.key] ?? 140);
    const totalWidth = Math.max(
      320,
      colWidths.reduce((sum, w) => sum + w, 0),
    );
    const headerHeight = 32;
    const rowHeight = 28;
    const totalHeight = headerHeight + Math.max(1, visibleRows.length) * rowHeight;

    const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
    const maxDprW = MAX_CANVAS_DIMENSION / totalWidth;
    const maxDprH = MAX_CANVAS_DIMENSION / totalHeight;
    const dpr = Math.max(0.5, Math.min(baseDpr, maxDprW, maxDprH));

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalWidth * dpr);
    canvas.height = Math.round(totalHeight * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to acquire 2D canvas context for table snapshot.');
    }

    ctx.scale(dpr, dpr);
    ctx.fillStyle = surfaceBg;
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    ctx.fillStyle = headerBg;
    ctx.fillRect(0, 0, totalWidth, headerHeight);

    ctx.font = `600 11px ${fontFamily}`;
    ctx.fillStyle = textColor;
    ctx.textBaseline = 'middle';

    let x = 0;
    for (let i = 0; i < cols.length; i++) {
      const w = colWidths[i];
      drawTruncatedText(ctx, cols[i].label.toUpperCase(), x + 12, headerHeight / 2, w - 24);
      x += w;
    }

    ctx.font = `400 11.5px ${fontFamily}`;
    visibleRows.forEach((row, rowIdx) => {
      const y = headerHeight + rowIdx * rowHeight;
      let cellX = 0;
      for (let colIdx = 0; colIdx < cols.length; colIdx++) {
        const col = cols[colIdx];
        const w = colWidths[colIdx];
        const formatted = this.store.formatCell(row[col.key], col);
        drawTruncatedText(ctx, formatted, cellX + 12, y + rowHeight / 2, w - 24);
        cellX += w;
      }
    });

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerHeight - 0.5);
    ctx.lineTo(totalWidth, headerHeight - 0.5);
    for (let rowIdx = 0; rowIdx < visibleRows.length; rowIdx++) {
      const lineY = headerHeight + (rowIdx + 1) * rowHeight - 0.5;
      ctx.moveTo(0, lineY);
      ctx.lineTo(totalWidth, lineY);
    }
    ctx.stroke();

    return canvasToImageBlob(canvas, extension, surfaceBg);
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
   * Updates sort state in the store and announces changes to screen readers.
   *
   * @param sortState Current active sort column and direction.
   */
  protected onSortChange(sortState: Sort): void {
    this.store.setSort(sortState.active, sortState.direction);
    const message =
      sortState.direction === 'asc'
        ? $localize`:@@common.sortedAscending:Sorted ascending`
        : sortState.direction === 'desc'
          ? $localize`:@@common.sortedDescending:Sorted descending`
          : $localize`:@@common.sortingCleared:Sorting cleared`;
    void this.liveAnnouncer.announce(message);
  }

  /**
   * Updates the active page slice when the user navigates or changes page size.
   *
   * @param event Paginator page change event.
   */
  protected onPageChange(event: PageEvent): void {
    this.store.setPage(event.pageIndex, event.pageSize);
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
   * Initiates pointer capture to resize a column horizontally.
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
    const minWidth = Math.max(MIN_COLUMN_WIDTH, column.minWidth ?? 0);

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
}

/**
 * Draws single-line text clipped with an ellipsis (`…`) when exceeding {@link maxWidth},
 * using binary search to minimize `measureText` calls on long strings.
 *
 * @param ctx Active 2D canvas rendering context.
 * @param text Raw string to draw.
 * @param x Horizontal anchor coordinate.
 * @param y Vertical baseline coordinate.
 * @param maxWidth Maximum available width in CSS pixels.
 */
function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
): void {
  if (maxWidth <= 0) return;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }

  const ellipsis = '…';
  let low = 0;
  let high = text.length;
  let best = 0;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (ctx.measureText(text.slice(0, mid) + ellipsis).width <= maxWidth) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  ctx.fillText(text.slice(0, best) + ellipsis, x, y);
}
