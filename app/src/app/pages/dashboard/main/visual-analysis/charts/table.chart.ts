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
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MenuComponent } from '@shared/components/menu.component';

/** Fallback width in pixels before initial data measurement completes. */
const FALLBACK_COLUMN_WIDTH = 130;

/** Minimum allowed column width in pixels during user resizing. */
const MIN_COLUMN_WIDTH = 76;

/** Horizontal padding + sort arrow + resize handle allowance for header cells (px). */
const HEADER_CHROME_WIDTH = 56;

/** Horizontal padding + safety margin for data cells (px). */
const CELL_CHROME_WIDTH = 32;

/**
 * Column definition for {@link TableChart}.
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
}

/**
 * Generic row record accepted by {@link TableChart}.
 */
export type TableRow = Record<string, unknown>;

/**
 * Compact tabular visualization component styled as a rounded application island
 * with one-time content-fitted initial widths, permanent lock against filter/pagination
 * shifts, user drag-resizing, per-column text filtering, sorting, and compact pagination.
 */
@Component({
  selector: 'app-table-chart',
  standalone: true,
  imports: [MatTableModule, MatSortModule, MatMenuModule, MatIconModule, MenuComponent],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      height: 100%;
      border-radius: var(--app-radius);
      border: 1px solid var(--app-card-border);
      background-color: var(--app-workspace-surface);
      color: var(--mat-sys-on-surface);
      box-shadow: var(--app-island-shadow);
      overflow: hidden;

      --mat-table-header-container-height: 30px;
      --mat-table-row-item-container-height: 28px;
      --mat-table-header-headline-size: 11px;
      --mat-table-row-item-label-text-size: 11.5px;
    }

    :host(.is-resizing) {
      cursor: col-resize;
      user-select: none;
    }

    .table-container {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: auto;
    }

    table.mat-mdc-table {
      table-layout: fixed;
      border-collapse: collapse;
    }

    th.mat-mdc-header-cell.column-header-cell {
      box-sizing: border-box;
      position: relative;
      padding: 0 12px;
      background-color: var(--app-subbar-surface);
      color: var(--mat-sys-on-surface-variant);
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      border-bottom: none;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .column-resize-handle {
      position: absolute;
      top: 4px;
      right: 0;
      bottom: 4px;
      width: 7px;
      cursor: col-resize;
      z-index: 2;
      display: flex;
      align-items: center;
      justify-content: center;

      &::after {
        content: '';
        width: 1px;
        height: 14px;
        background-color: var(--mat-sys-outline-variant);
        transition:
          width 120ms ease,
          background-color 120ms ease;
      }

      &:hover::after,
      &.active::after {
        width: 2px;
        background-color: var(--app-selection-accent);
      }
    }

    tr.filter-header-row {
      height: 32px;
    }

    th.mat-mdc-header-cell.filter-header-cell {
      box-sizing: border-box;
      padding: 2px 8px 6px;
      background-color: var(--app-subbar-surface);
      border-bottom: 1px solid var(--app-card-border);
      white-space: nowrap;
      overflow: hidden;
    }

    .column-filter-wrapper {
      position: relative;
      display: flex;
      align-items: center;
      width: 100%;
      min-width: 0;
    }

    .column-filter-input {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      height: 23px;
      padding: 0 20px 0 7px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--app-workspace-surface);
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      font-size: 11px;
      font-weight: 400;
      line-height: 1.2;
      outline: none;
      transition: border-color 140ms ease;

      &::placeholder {
        color: var(--mat-sys-on-surface-variant);
        opacity: 0.7;
      }

      &:hover {
        border-color: var(--mat-sys-outline);
      }

      &:focus {
        border-color: var(--app-selection-accent);
      }
    }

    .column-filter-clear {
      position: absolute;
      right: 3px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 16px;
      height: 16px;
      padding: 0;
      border: none;
      border-radius: var(--app-radius-sm);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;

      mat-icon {
        font-size: 13px;
        width: 13px;
        height: 13px;
      }

      &:hover {
        background-color: var(--app-selection-bg);
        color: var(--mat-sys-on-surface);
      }
    }

    td.mat-mdc-cell {
      box-sizing: border-box;
      padding: 0 12px;
      font-size: 11.5px;
      line-height: 1.25;
      color: var(--mat-sys-on-surface);
      border-bottom: 1px solid color-mix(in srgb, var(--mat-sys-outline-variant) 45%, transparent);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    tr.mat-mdc-row:last-child td.mat-mdc-cell {
      border-bottom: none;
    }

    tr.mat-mdc-row:hover td.mat-mdc-cell {
      background-color: var(--app-selection-bg);
    }

    .empty-state {
      position: sticky;
      left: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      flex: 1;
      min-height: 160px;
      padding: 24px;
      text-align: center;
      color: var(--mat-sys-on-surface-variant);
    }

    .empty-icon {
      font-size: 28px;
      width: 28px;
      height: 28px;
      opacity: 0.65;
    }

    .empty-message {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.4;
    }

    .table-paginator {
      box-sizing: border-box;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 14px;
      height: 36px;
      padding: 0 10px;
      background-color: var(--app-subbar-surface);
      border-top: 1px solid var(--app-card-border);
      color: var(--mat-sys-on-surface-variant);
      font-size: 11.5px;
      font-variant-numeric: tabular-nums;
      user-select: none;
    }

    .page-size-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .page-size-trigger {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 52px;
      height: 24px;
      padding: 0 5px 0 8px;
      border-radius: var(--app-radius-sm, 4px);
      border: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--app-workspace-surface);
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      cursor: pointer;
      transition:
        border-color 140ms ease,
        background-color 140ms ease;

      &:hover {
        border-color: var(--mat-sys-outline);
      }

      &:focus-visible,
      &[aria-expanded='true'] {
        border-color: var(--app-selection-accent);
        outline: none;
      }

      mat-icon {
        width: 16px;
        height: 16px;
        font-size: 16px;
        line-height: 16px;
        color: var(--mat-sys-on-surface-variant);
      }
    }

    .page-size-option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-width: 96px;
      font-variant-numeric: tabular-nums;

      &.active {
        font-weight: 600;
        color: var(--mat-sys-primary);
      }

      mat-icon {
        width: 16px;
        height: 16px;
        font-size: 16px;
        line-height: 16px;
        margin-right: 0;
        color: var(--mat-sys-primary);
      }
    }

    .page-range {
      white-space: nowrap;
    }

    .page-nav-buttons {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }

    .page-nav-btn {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: var(--app-radius-sm, 4px);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 120ms ease,
        color 120ms ease;

      mat-icon {
        width: 18px;
        height: 18px;
        font-size: 18px;
        line-height: 18px;
      }

      &:hover:not(:disabled) {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 7%, transparent);
        color: var(--mat-sys-on-surface);
      }

      &:focus-visible {
        outline: 1.5px solid var(--app-selection-accent);
      }

      &:disabled {
        opacity: 0.35;
        cursor: default;
      }
    }
  `,
  host: {
    '[class.is-resizing]': 'resizingColumnKey() !== null',
  },
  template: `
    @if (displayedColumns().length > 0) {
      <div class="table-container">
        <table
          #tableEl
          mat-table
          matSort
          [style.width.px]="totalTableWidth()"
          [style.min-width.px]="totalTableWidth()"
          [style.max-width.px]="totalTableWidth()"
          [dataSource]="pagedData()"
          (matSortChange)="onSortChange($event)"
        >
          <colgroup>
            @for (column of columns(); track column.key) {
              @let colWidth = resolvedColumnWidths()[column.key];
              <col [style.width.px]="colWidth" />
            }
          </colgroup>

          @for (column of columns(); track column.key) {
            @let colWidth = resolvedColumnWidths()[column.key];

            <!-- Sortable & resizable header definition -->
            <ng-container [matColumnDef]="column.key">
              <th
                mat-header-cell
                *matHeaderCellDef
                mat-sort-header
                class="column-header-cell"
                [style.width.px]="colWidth"
                [style.min-width.px]="colWidth"
                [style.max-width.px]="colWidth"
              >
                {{ column.label }}
                <span
                  class="column-resize-handle"
                  [class.active]="resizingColumnKey() === column.key"
                  role="separator"
                  aria-orientation="vertical"
                  i18n-aria-label
                  aria-label="Resize column"
                  (click)="$event.stopPropagation()"
                  (dblclick)="onResizeReset($event, column)"
                  (pointerdown)="onResizeStart($event, column)"
                ></span>
              </th>
              <td
                mat-cell
                *matCellDef="let row"
                [style.width.px]="colWidth"
                [style.min-width.px]="colWidth"
                [style.max-width.px]="colWidth"
                [title]="formatCell(row[column.key])"
              >
                {{ formatCell(row[column.key]) }}
              </td>
            </ng-container>

            <!-- Per-column text filter header definition -->
            <ng-container [matColumnDef]="column.key + '__filter'">
              <th
                mat-header-cell
                *matHeaderCellDef
                class="filter-header-cell"
                [style.width.px]="colWidth"
                [style.min-width.px]="colWidth"
                [style.max-width.px]="colWidth"
              >
                @if (column.filterable !== false) {
                  @let filterValue = columnFilters()[column.key] ?? '';
                  <div class="column-filter-wrapper">
                    <input
                      type="text"
                      size="1"
                      class="column-filter-input"
                      i18n-placeholder
                      placeholder="Filter..."
                      [attr.aria-label]="column.label"
                      [value]="filterValue"
                      (input)="updateColumnFilter(column.key, $any($event.target).value)"
                    />
                    @if (filterValue) {
                      <button
                        type="button"
                        class="column-filter-clear"
                        i18n-aria-label
                        aria-label="Clear filter"
                        (click)="clearColumnFilter(column.key)"
                      >
                        <mat-icon aria-hidden="true">close</mat-icon>
                      </button>
                    }
                  </div>
                }
              </th>
            </ng-container>
          }

          <tr mat-header-row *matHeaderRowDef="displayedColumns(); sticky: true"></tr>
          <tr
            mat-header-row
            *matHeaderRowDef="filterColumnIds(); sticky: true"
            class="filter-header-row"
          ></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>
        </table>

        @if (pagedData().length === 0) {
          <div class="empty-state">
            <mat-icon class="empty-icon" aria-hidden="true">{{ emptyIcon() }}</mat-icon>
            <p class="empty-message">{{ emptyMessage() }}</p>
          </div>
        }
      </div>

      <div class="table-paginator" role="navigation" i18n-aria-label aria-label="Pagination">
        <div class="page-size-group">
          <span i18n>Items per page:</span>
          <button
            type="button"
            class="page-size-trigger"
            [matMenuTriggerFor]="pageSizeMenu.menu()"
            i18n-aria-label
            aria-label="Items per page"
          >
            <span>{{ pageSize() }}</span>
            <mat-icon aria-hidden="true">arrow_drop_down</mat-icon>
          </button>

          <app-menu #pageSizeMenu i18n-title title="Items per page" yPosition="above">
            @for (option of pageSizeOptions(); track option) {
              <button mat-menu-item type="button" (click)="setPageSize(option)">
                <span class="page-size-option" [class.active]="pageSize() === option">
                  <span>{{ option }}</span>
                  @if (pageSize() === option) {
                    <mat-icon aria-hidden="true">check</mat-icon>
                  }
                </span>
              </button>
            }
          </app-menu>
        </div>

        <span class="page-range">{{ rangeLabel() }}</span>

        <div class="page-nav-buttons">
          <button
            type="button"
            class="page-nav-btn"
            [disabled]="!canGoPrevious()"
            i18n-aria-label
            aria-label="First page"
            (click)="goToFirstPage()"
          >
            <mat-icon aria-hidden="true">first_page</mat-icon>
          </button>
          <button
            type="button"
            class="page-nav-btn"
            [disabled]="!canGoPrevious()"
            i18n-aria-label
            aria-label="Previous page"
            (click)="goToPreviousPage()"
          >
            <mat-icon aria-hidden="true">chevron_left</mat-icon>
          </button>
          <button
            type="button"
            class="page-nav-btn"
            [disabled]="!canGoNext()"
            i18n-aria-label
            aria-label="Next page"
            (click)="goToNextPage()"
          >
            <mat-icon aria-hidden="true">chevron_right</mat-icon>
          </button>
          <button
            type="button"
            class="page-nav-btn"
            [disabled]="!canGoNext()"
            i18n-aria-label
            aria-label="Last page"
            (click)="goToLastPage()"
          >
            <mat-icon aria-hidden="true">last_page</mat-icon>
          </button>
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableChart {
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

  private readonly tableElement = viewChild<ElementRef<HTMLTableElement>>('tableEl');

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

  /**
   * Immutable pixel width for every column:
   * 1. Manual user drag width (`customWidths`)
   * 2. Explicit column definition width (`column.width`)
   * 3. One-time initial content-fitted width (`lockedWidths`)
   * 4. Pre-data fallback width (`column.minWidth ?? FALLBACK_COLUMN_WIDTH`)
   */
  protected readonly resolvedColumnWidths = computed<Record<string, number>>(() => {
    const overrides = this.customWidths();
    const locked = this.lockedWidths();
    const widths: Record<string, number> = {};

    for (const col of this.columns()) {
      widths[col.key] =
        overrides[col.key] ?? col.width ?? locked[col.key] ?? col.minWidth ?? FALLBACK_COLUMN_WIDTH;
    }

    return widths;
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
      // Reset to first page whenever the underlying dataset changes.
      this.data();
      this.pageIndex.set(0);
    });

    effect(() => {
      // Reset locked/custom widths only if the column schema itself changes.
      this.columns();
      this.hasLockedInitialWidths.set(false);
      this.lockedWidths.set({});
      this.customWidths.set({});
    });

    effect(() => {
      // Compute and lock initial widths once when the first visible rows arrive.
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
   * Only the dragged column changes width; all other columns keep their exact width.
   *
   * @param event Pointer down event on the resize handle.
   * @param column Target column definition.
   */
  protected onResizeStart(event: PointerEvent, column: TableColumn): void {
    event.preventDefault();
    event.stopPropagation();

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
  protected updateColumnFilter(key: string, value: string): void {
    this.columnFilters.update((current) => ({ ...current, [key]: value }));
    this.pageIndex.set(0);
  }

  /**
   * Clears the active text filter for a specific column.
   *
   * @param key Column property key.
   */
  protected clearColumnFilter(key: string): void {
    this.updateColumnFilter(key, '');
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
  protected setPageSize(size: number): void {
    if (this.pageSize() !== size) {
      this.pageSize.set(size);
      this.pageIndex.set(0);
    }
  }

  protected goToFirstPage(): void {
    this.pageIndex.set(0);
  }

  protected goToPreviousPage(): void {
    this.pageIndex.update((index) => Math.max(0, index - 1));
  }

  protected goToNextPage(): void {
    this.pageIndex.update((index) => Math.min(this.totalPages() - 1, index + 1));
  }

  protected goToLastPage(): void {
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
