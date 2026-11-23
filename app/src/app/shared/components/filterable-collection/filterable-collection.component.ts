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
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { DomSanitizer } from '@angular/platform-browser';
import { CollectionStore } from '@core/stores/features/collection.feature';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';

/**
 * Template context provided to rows projected via `filterableItem`.
 */
export type FilterableCollectionItemContext<Id> = {
  $implicit: Id;
  selected: boolean;
  toggle: () => void;
};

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
 * search input with predictive autocomplete suggestions, selection-intersection toggle,
 * toolbar quick actions, optional dropdown filter menu, and persistent alphabetical sort toggle.
 */
@Component({
  selector: 'app-filterable-collection',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    MatCheckboxModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    AutocompleteDirective,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  styleUrl: './filterable-collection.component.scss',
  templateUrl: './filterable-collection.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterableCollectionComponent<Id> {
  private readonly injector = inject(Injector);
  private readonly iconRegistry = inject(MatIconRegistry);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly viewport = viewChild(CdkVirtualScrollViewport);

  /** Backing collection store managing filtering, sorting, scope, and selection state. */
  readonly store = input.required<CollectionStore<Id>>();

  /** Search input placeholder text. */
  readonly placeholder = input($localize`Filter...`);

  /** Height in pixels of each virtualized row. */
  readonly itemSize = input(36);

  /** Track-by function for virtualized IDs. */
  readonly trackBy = input<(index: number, id: Id) => unknown>((_index: number, id: Id) => id);

  /**
   * Optional fallback formatter converting a filtered item ID into a suggestion label
   * when `labelsById` is not available on the store.
   */
  readonly formatSuggestion = input<(id: Id) => string>((id: Id) => String(id));

  protected readonly itemTemplate = contentChild.required(FilterableItemDirective, {
    read: TemplateRef<FilterableCollectionItemContext<Id>>,
  });

  protected readonly actionsTemplate = contentChild(FilterableActionsDirective, {
    read: TemplateRef,
  });

  protected readonly filtersTemplate = contentChild(FilterableFiltersDirective, {
    read: TemplateRef,
  });

  /** Distinct suggestion strings derived from currently filtered items. */
  protected readonly autocompleteOptions = computed<readonly string[]>(() => {
    const storeValue = this.store() as unknown as {
      filteredIds: () => readonly Id[];
      labelsById?: () => Map<Id, string>;
    };
    const labelsMap = storeValue.labelsById?.();
    const formatter = this.formatSuggestion();
    const unique = new Set<string>();

    for (const id of storeValue.filteredIds()) {
      const label = (labelsMap?.get(id) ?? formatter(id)).trim();
      if (label) {
        unique.add(label);
      }
    }

    return [...unique].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    );
  });

  /** Accessible label for the bulk selection checkbox based on current selection state. */
  protected readonly selectAllLabel = computed(() =>
    this.store().isCompleteSelection() ? $localize`Deselect all` : $localize`Select all`,
  );

  /** Localized tooltip reflecting the current selection-intersection state. */
  protected readonly intersectionTooltip = computed(() =>
    this.store().isIntersected()
      ? $localize`Intersection enabled`
      : $localize`Intersection disabled`,
  );

  /** SVG icon name reflecting the active sort direction stored in the collection store. */
  protected readonly sortIcon = computed(() => {
    switch (this.store().sortDirection()) {
      case 'asc':
        return 'sort_alpha_asc';
      case 'desc':
        return 'sort_alpha_desc';
      default:
        return 'sort_alpha';
    }
  });

  /** Accessible description and tooltip for the sort toggle button. */
  protected readonly sortLabel = computed(() => {
    switch (this.store().sortDirection()) {
      case 'asc':
        return $localize`Sorted alphabetically (A-Z)`;
      case 'desc':
        return $localize`Sorted alphabetically (Z-A)`;
      default:
        return $localize`Sort alphabetically`;
    }
  });

  /** Number of active domain filters shown on the filter menu badge. */
  protected readonly activeFiltersBadge = computed(() => this.store().activeFiltersCount());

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
   * Toggles selection intersection scope and immediately refreshes its tooltip text.
   *
   * @param tooltip Material tooltip instance attached to the scope toggle button.
   */
  protected onToggleIntersection(tooltip: MatTooltip): void {
    this.store().toggleIntersected();
    queueMicrotask(() => tooltip.show(0));
  }

  /**
   * Toggles bulk selection across currently filtered items.
   */
  protected onToggleItems(): void {
    this.store().toggleItems();
  }

  /**
   * Updates the collection search term.
   *
   * @param value Raw text entered in the search input.
   */
  protected onSearchInput(value: string): void {
    this.store().setTerm(value);
  }

  /**
   * Clears the active search term.
   */
  protected onClearSearch(): void {
    this.store().setTerm('');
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

  /**
   * Toggles selection state for a single item identifier.
   *
   * @param id Target item identifier.
   */
  protected onToggleItem(id: Id): void {
    this.store().toggleItem(id);
  }

  /**
   * Cycles sort direction in the backing store and refreshes its tooltip text.
   *
   * @param tooltip Material tooltip instance attached to the sort toggle button.
   */
  protected onToggleSort(tooltip: MatTooltip): void {
    this.store().toggleSortDirection();
    queueMicrotask(() => tooltip.show(0));
  }
}
