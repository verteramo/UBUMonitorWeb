/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  effect,
  inject,
  Injector,
  input,
  Signal,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { DomSanitizer } from '@angular/platform-browser';
import { MenuComponent } from '@shared/components/menu.component';

/**
 * Sort direction state for collection items (`null` preserves source order).
 */
export type SortDirection = 'asc' | 'desc' | null;

/**
 * Contract required from a collection store to power `FilterableCollectionComponent`.
 */
export interface CollectionStoreContract<Id> {
  readonly term: Signal<string>;
  readonly filteredIds: Signal<Id[]>;
  readonly selectedIds: Signal<Id[]>;
  readonly isCompleteSelection: Signal<boolean>;
  readonly isPartialSelection: Signal<boolean>;
  readonly activeFiltersCount?: Signal<number>;
  readonly labelsById?: Signal<ReadonlyMap<Id, string>>;

  setTerm(term: string): void;
  isSelected(id: Id): boolean;
  toggleItem(id: Id): void;
  toggleItems(): void;
  clearSelection(): void;
}

/**
 * Template context provided to rows projected via `filterableItem`.
 */
export interface FilterableCollectionItemContext<Id> {
  $implicit: Id;
  selected: boolean;
  toggle: () => void;
}

/**
 * Template directive identifying optional quick-action buttons rendered in the toolbar.
 */
@Directive({
  selector: 'ng-template[filterableActions]',
  standalone: true,
})
export class FilterableActionsDirective {}

/**
 * Template directive identifying the virtualized row template.
 */
@Directive({
  selector: 'ng-template[filterableItem]',
  standalone: true,
})
export class FilterableItemDirective {}

/**
 * Template directive identifying the optional extra filters menu template.
 */
@Directive({
  selector: 'ng-template[filterableFilters]',
  standalone: true,
})
export class FilterableFiltersDirective {}

/**
 * Generic virtualized filterable collection component with integrated bulk selection,
 * search input, toolbar quick actions, optional dropdown filter menu, and alphabetical sort toggle.
 */
@Component({
  selector: 'app-filterable-collection',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    MatCheckboxModule,
    MatIconModule,
    MatMenuModule,
    MenuComponent,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background-color: var(--mat-sys-surface);
      --app-selection-col-width: 32px;
      --mat-checkbox-state-layer-size: 32px;
      --mdc-checkbox-state-layer-size: 32px;
    }

    .filter-row {
      box-sizing: border-box;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 6px;
      min-height: 38px;
      padding: 6px 8px 4px;
      overflow: visible;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--app-subbar-surface);
      color: var(--mat-sys-on-surface);
    }

    .row-checkbox {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--app-selection-col-width);
      height: var(--app-selection-col-width);
      margin: 0;
    }

    ::ng-deep .row-checkbox .mdc-form-field {
      margin: 0;
    }

    .search-box {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 4px;
      flex: 1;
      min-width: 0;
      height: 26px;
      padding: 0 5px 0 7px;
      border-radius: var(--app-radius-sm, 4px);
      border: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--mat-sys-surface);
      transition:
        border-color 140ms ease,
        box-shadow 140ms ease;

      &:hover {
        border-color: var(--mat-sys-outline);
      }

      &:focus-within {
        border-color: var(--mat-sys-primary);
        box-shadow: 0 0 0 1px var(--mat-sys-primary);
      }

      input {
        flex: 1;
        min-width: 0;
        width: 100%;
        height: 100%;
        padding: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--mat-sys-on-surface);
        font-family: inherit;
        font-size: 12px;
        line-height: 1.2;

        &::placeholder {
          color: var(--mat-sys-on-surface-variant);
          opacity: 0.75;
        }
      }

      .search-icon {
        flex-shrink: 0;
        width: 15px;
        height: 15px;
        font-size: 15px;
        line-height: 15px;
        color: var(--mat-sys-on-surface-variant);
        opacity: 0.7;
        pointer-events: none;
      }

      .clear-btn {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--mat-sys-on-surface-variant);
        cursor: pointer;
        transition:
          background-color 120ms ease,
          color 120ms ease;

        mat-icon {
          width: 13px;
          height: 13px;
          font-size: 13px;
          line-height: 13px;
        }

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-on-surface) 8%, transparent);
          color: var(--mat-sys-on-surface);
        }

        &:focus-visible {
          outline: 1.5px solid var(--mat-sys-primary);
        }
      }
    }

    .toolbar-actions {
      --mdc-icon-button-state-layer-size: 24px;
      --mat-icon-button-state-layer-size: 24px;
      --mdc-icon-button-icon-size: 16px;
      --mat-icon-button-icon-size: 16px;
    }

    .toolbar-btn,
    .filter-menu-btn,
    .toolbar-actions ::ng-deep button {
      position: relative;
      box-sizing: border-box;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      min-width: 24px;
      min-height: 24px;
      padding: 0;
      border-radius: var(--app-radius-sm, 4px);
      border: 1px solid transparent;
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease;

      mat-icon {
        width: 16px;
        height: 16px;
        font-size: 16px;
        line-height: 16px;
        transition: transform 140ms ease;
      }

      &:hover:not(:disabled) {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 6%, transparent);
        color: var(--mat-sys-on-surface);
      }

      &.has-filters,
      &.active {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent);
        border-color: color-mix(in srgb, var(--mat-sys-primary) 30%, transparent);
        color: var(--mat-sys-primary);

        &:hover:not(:disabled) {
          background-color: color-mix(in srgb, var(--mat-sys-primary) 18%, transparent);
        }
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 1px;
      }
    }

    .filter-menu-btn.has-filters mat-icon {
      transform: translate(-1px, 1px);
    }

    .filter-badge {
      position: absolute;
      top: -2px;
      right: -1px;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 12px;
      height: 12px;
      padding: 0 2.5px;
      border-radius: 999px;
      border: 1px solid var(--app-subbar-surface);
      background-color: var(--mat-sys-primary);
      color: var(--mat-sys-on-primary);
      font-size: 8px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      pointer-events: none;
    }

    .toolbar-actions ::ng-deep .mat-mdc-button-touch-target {
      width: 24px;
      height: 24px;
    }

    .filters-menu-content {
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 200px;
    }

    .collection-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 0 8px;
      border-bottom: 1px solid color-mix(in srgb, var(--mat-sys-outline-variant) 55%, transparent);
      cursor: pointer;
      user-select: none;
      transition: background-color 120ms ease;

      &:hover {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 4%, transparent);
      }

      &.selected {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 8%, transparent);

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent);
        }
      }
    }

    .row-content {
      display: flex;
      align-items: center;
      flex: 1;
      min-width: 0;
      height: 100%;
    }
  `,
  template: `
    <div class="filter-row">
      <mat-checkbox
        class="row-checkbox"
        [attr.aria-label]="selectAllLabel()"
        [checked]="store().isCompleteSelection()"
        [indeterminate]="store().isPartialSelection()"
        (change)="store().toggleItems()"
      />

      <div class="search-box">
        <input
          #searchInput
          type="text"
          [placeholder]="placeholder()"
          [value]="store().term()"
          (input)="store().setTerm(searchInput.value)"
        />
        @if (store().term()) {
          <button
            type="button"
            class="clear-btn"
            i18n-aria-label
            aria-label="Clear"
            (click)="store().setTerm('')"
          >
            <mat-icon aria-hidden="true">close</mat-icon>
          </button>
        } @else {
          <mat-icon class="search-icon" aria-hidden="true">search</mat-icon>
        }
      </div>

      <div class="app-icon-group toolbar-actions">
        @if (actionsTemplate(); as actionsTpl) {
          <ng-container *ngTemplateOutlet="actionsTpl" />
        }

        @if (filtersTemplate(); as filtersTpl) {
          @let activeCount = activeFiltersBadge();
          <button
            type="button"
            class="filter-menu-btn"
            [class.has-filters]="activeCount > 0"
            [matMenuTriggerFor]="filterMenu.menu()"
            i18n-aria-label
            aria-label="Filters"
          >
            <mat-icon aria-hidden="true">filter_alt</mat-icon>
            @if (activeCount > 0) {
              <span class="filter-badge" aria-hidden="true">{{ activeCount }}</span>
            }
          </button>

          <app-menu #filterMenu i18n-title title="Filters" xPosition="before">
            <div class="filters-menu-content" (click)="$event.stopPropagation()">
              <ng-container *ngTemplateOutlet="filtersTpl" />
            </div>
          </app-menu>
        }

        <button
          type="button"
          class="toolbar-btn"
          [class.active]="sortDirection() !== null"
          [attr.aria-label]="sortLabel()"
          (click)="toggleSort()"
        >
          <mat-icon [svgIcon]="sortIcon()" aria-hidden="true" />
        </button>
      </div>
    </div>

    <cdk-virtual-scroll-viewport
      [itemSize]="itemSize()"
      [minBufferPx]="itemSize() * 5"
      [maxBufferPx]="itemSize() * 10"
      class="app-virtual-viewport"
    >
      @let ctx = itemContext();
      <div
        *cdkVirtualFor="let id of displayedIds(); trackBy: trackBy()"
        class="collection-row"
        [style.height.px]="itemSize()"
        [class.selected]="store().isSelected(id)"
        (click)="store().toggleItem(id)"
      >
        @let selected = store().isSelected(id);
        <mat-checkbox
          class="row-checkbox"
          [checked]="selected"
          (click)="$event.stopPropagation()"
          (change)="store().toggleItem(id)"
        />
        <div class="row-content">
          <ng-container
            *ngTemplateOutlet="
              itemTemplate();
              context: { $implicit: id, selected: selected, toggle: ctx.toggle(id) }
            "
          />
        </div>
      </div>
    </cdk-virtual-scroll-viewport>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterableCollectionComponent<Id> {
  private readonly injector = inject(Injector);
  private readonly iconRegistry = inject(MatIconRegistry);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  /** Backing collection store managing filtering and selection state. */
  readonly store = input.required<CollectionStoreContract<Id>>();

  /** Search input placeholder text. */
  readonly placeholder = input($localize`Filter...`);

  /** Height in pixels of each virtualized row. */
  readonly itemSize = input(36);

  /** Track-by function for virtualized IDs. */
  readonly trackBy = input<(index: number, id: Id) => unknown>((_index: number, id: Id) => id);

  /** Active sort direction; defaults to `'asc'` so every collection starts sorted A-Z with the toggle active. */
  protected readonly sortDirection = signal<SortDirection>('asc');

  protected readonly itemTemplate = contentChild.required(FilterableItemDirective, {
    read: TemplateRef<FilterableCollectionItemContext<Id>>,
  });

  protected readonly actionsTemplate = contentChild(FilterableActionsDirective, {
    read: TemplateRef,
  });

  protected readonly filtersTemplate = contentChild(FilterableFiltersDirective, {
    read: TemplateRef,
  });

  /** Accessible label for the bulk selection checkbox based on current selection state. */
  protected readonly selectAllLabel = computed(() =>
    this.store().isCompleteSelection() ? $localize`Deselect all` : $localize`Select all`,
  );

  /** SVG icon name reflecting the active sort direction. */
  protected readonly sortIcon = computed(() => {
    switch (this.sortDirection()) {
      case 'asc':
        return 'sort_alpha_asc';
      case 'desc':
        return 'sort_alpha_desc';
      default:
        return 'sort_alpha';
    }
  });

  /** Accessible description for the sort toggle button. */
  protected readonly sortLabel = computed(() => {
    switch (this.sortDirection()) {
      case 'asc':
        return $localize`Sorted alphabetically (A-Z)`;
      case 'desc':
        return $localize`Sorted alphabetically (Z-A)`;
      default:
        return $localize`Sort alphabetically`;
    }
  });

  /** Number of active domain filters shown on the filter menu badge. */
  protected readonly activeFiltersBadge = computed(() => this.store().activeFiltersCount?.() ?? 0);

  /** Filtered IDs ordered according to the active `sortDirection` without mutating the store. */
  protected readonly displayedIds = computed(() => {
    const ids = this.store().filteredIds();
    const dir = this.sortDirection();
    if (!dir) {
      return ids;
    }

    const labels = this.store().labelsById?.();
    const factor = dir === 'asc' ? 1 : -1;

    return [...ids].sort((a, b) => {
      const labelA = labels?.get(a) ?? String(a);
      const labelB = labels?.get(b) ?? String(b);
      return factor * labelA.localeCompare(labelB);
    });
  });

  /** Helper factory providing per-row toggle callbacks to projected item templates. */
  protected readonly itemContext = computed(() => ({
    toggle: (id: Id) => () => this.store().toggleItem(id),
  }));

  constructor() {
    for (const icon of ['sort_alpha', 'sort_alpha_asc', 'sort_alpha_desc']) {
      this.iconRegistry.addSvgIcon(
        icon,
        this.sanitizer.bypassSecurityTrustResourceUrl(`svg/${icon}.svg`),
      );
    }

    effect(() => {
      this.displayedIds();
      afterNextRender(
        () => {
          this.viewport()?.checkViewportSize();
        },
        { injector: this.injector },
      );
    });
  }

  /**
   * Cycles sort direction through `'asc' -> 'desc' -> null -> 'asc'`.
   */
  protected toggleSort(): void {
    this.sortDirection.update((current) => {
      if (current === null) return 'asc';
      if (current === 'asc') return 'desc';
      return null;
    });
  }
}
