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
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule, MatIconRegistry } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { DomSanitizer } from '@angular/platform-browser';
import { CollectionStore } from '@core/stores/features/collection.feature';

/**
 * Template context provided to rows projected via `filterableItem`.
 */
export type FilterableCollectionItemContext = {
  $implicit: number;
  selected: boolean;
  highlighted: boolean;
  toggle: () => void;
};

/**
 * Template directive identifying optional quick-action buttons rendered in the toolbar.
 */
@Directive({
  selector: 'ng-template[filterableActions]',
})
export class FilterableActionsDirective {}

/**
 * Template directive identifying the virtualized row template.
 */
@Directive({
  selector: 'ng-template[filterableItem]',
})
export class FilterableItemDirective {}

/**
 * Template directive identifying the optional extra filters menu template.
 */
@Directive({
  selector: 'ng-template[filterableFilters]',
})
export class FilterableFiltersDirective {}

/**
 * Generic virtualized filterable collection component with integrated bulk selection,
 * search input, selection-intersection toggle, toolbar quick actions, optional dropdown
 * filter menu, bidirectional item hover highlighting, and persistent alphabetical sort toggle.
 */
@Component({
  selector: 'app-filterable-collection',
  imports: [
    NgTemplateOutlet,
    MatCheckboxModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  styleUrl: './filterable-collection.component.scss',
  templateUrl: './filterable-collection.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterableCollectionComponent<Item = unknown> {
  private readonly injector = inject(Injector);
  private readonly iconRegistry = inject(MatIconRegistry);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  /** Backing collection store managing filtering, sorting, scope, highlight, and selection state. */
  readonly store = input.required<CollectionStore<Item>>();

  /** Search input placeholder text. */
  readonly placeholder = input($localize`:@@common.filter:Filter...`);

  /** Height in pixels of each virtualized row. */
  readonly itemSize = input(36);

  /** Track-by function for virtualized IDs. */
  readonly trackBy = input<(index: number, id: number) => unknown>(
    (_index: number, id: number) => id,
  );

  protected readonly itemTemplate = contentChild.required(FilterableItemDirective, {
    read: TemplateRef<FilterableCollectionItemContext>,
  });

  protected readonly actionsTemplate = contentChild(FilterableActionsDirective, {
    read: TemplateRef,
  });

  protected readonly filtersTemplate = contentChild(FilterableFiltersDirective, {
    read: TemplateRef,
  });

  /** Accessible label for the bulk selection checkbox based on current selection state. */
  protected readonly selectAllLabel = computed(() =>
    this.store().isCompleteSelection() ? $localize`:@@shared.deselectAll:Deselect all` : $localize`:@@shared.selectAll:Select all`,
  );

  /** Accessible label reflecting the current selection-intersection state. */
  protected readonly intersectionLabel = computed(() =>
    this.store().intersection()
      ? $localize`:@@shared.intersectionEnabled:Intersection enabled`
      : $localize`:@@shared.intersectionDisabled:Intersection disabled`,
  );

  /** SVG icon name reflecting the active sort direction stored in the collection store. */
  protected readonly sortIcon = computed(() => {
    switch (this.store().sortDirection()) {
      case 'asc':
        return 'sort_alpha_asc';
      case 'desc':
        return 'sort_alpha_desc';
      case 'none':
        return 'sort_alpha';
    }
  });

  /** Accessible description for the sort toggle button. */
  protected readonly sortLabel = computed(() => {
    switch (this.store().sortDirection()) {
      case 'asc':
        return $localize`:@@shared.sortedAlphabeticallyAZ:Sorted alphabetically (A-Z)`;
      case 'desc':
        return $localize`:@@shared.sortedAlphabeticallyZA:Sorted alphabetically (Z-A)`;
      case 'none':
        return $localize`:@@shared.sortAlphabetically:Sort alphabetically`;
    }
  });

  /** Number of active domain filters shown on the filter menu badge. */
  protected readonly activeFiltersBadge = computed(() => this.store().activeFiltersCount());

  /** Helper factory providing per-row toggle callbacks to projected item templates. */
  protected readonly itemContext = computed(() => ({
    toggle: (id: number) => () => this.store().toggleSelection(id),
  }));

  constructor() {
    for (const icon of ['sort_alpha', 'sort_alpha_asc', 'sort_alpha_desc']) {
      this.iconRegistry.addSvgIcon(
        icon,
        this.sanitizer.bypassSecurityTrustResourceUrl(`/assets/svg/${icon}.svg`),
      );
    }

    effect(() => {
      this.store().filteredIds();
      afterNextRender(
        () => {
          this.viewport()?.checkViewportSize();
        },
        { injector: this.injector },
      );
    });
  }

  /**
   * Highlights the hovered collection item in the backing store.
   *
   * @param id Hovered item identifier.
   */
  protected onRowMouseEnter(id: number): void {
    this.store().setHighlightedId(id);
  }

  /**
   * Clears the highlighted item identifier when leaving a row if it still matches that row.
   *
   * @param id Left item identifier.
   */
  protected onRowMouseLeave(id: number): void {
    if (this.store().highlightedId() === id) {
      this.store().setHighlightedId(null);
    }
  }

  /**
   * Ensures any active row highlight is cleared when the pointer exits the virtual viewport.
   */
  protected onViewportMouseLeave(): void {
    if (this.store().highlightedId() !== null) {
      this.store().setHighlightedId(null);
    }
  }

  /**
   * Toggles selection intersection scope.
   */
  protected onToggleIntersection(): void {
    this.store().toggleIntersection();
  }

  /**
   * Toggles bulk selection across currently filtered items.
   */
  protected onToggleFilteredSelection(): void {
    this.store().toggleFilteredSelection();
  }

  /**
   * Toggles selection state for a single item identifier.
   *
   * @param id Target item identifier.
   */
  protected onToggleSelection(id: number): void {
    this.store().toggleSelection(id);
  }

  /**
   * Cycles sort direction in the backing store.
   */
  protected onToggleSortDirection(): void {
    this.store().toggleSortDirection();
  }

  /**
   * Updates the collection search term.
   *
   * @param value Raw text entered in the search input.
   */
  protected onSetTerm(value: string): void {
    this.store().setTerm(value);
  }

  /**
   * Clears the active search term.
   */
  protected onClearTerm(): void {
    this.store().clearTerm();
  }

  /**
   * Prevents clicks inside the filter menu panel from closing the menu prematurely.
   *
   * @param event Click event originating inside the menu content container.
   */
  protected onMenuContentClick(event: MouseEvent): void {
    event.stopPropagation();
  }

  /**
   * Prevents row click propagation when interacting directly with the row checkbox.
   *
   * @param event Mouse event from the row checkbox.
   */
  protected onCheckboxClick(event: MouseEvent): void {
    event.stopPropagation();
  }
}
