/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import {
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';

type EventsFilters = {
  components: string[];
};

const initialEventsFilters: EventsFilters = {
  components: [],
};

/**
 * Collection store managing Moodle component-event pair selection and filtering.
 */
export const EventsStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:events',
    itemsFn: (dataset) => dataset.events,
    idFn: (item) => item.id,
    searchFn: (item) => `${item.component} ${item.event}`,
    filters: initialEventsFilters,
    computeFiltersFn: ({ components }) => ({
      componentSet: new Set(components()),
    }),
    predicateFn: (item, { componentSet }) => !componentSet.size || componentSet.has(item.component),
  }),
);

/**
 * Tab view for browsing, filtering, and selecting Moodle log events grouped with their component.
 */
@Component({
  selector: 'app-events-metric',
  imports: [
    MatButtonModule,
    MatSelectModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" [itemSize]="44">
      <ng-template filterableFilters>
        @if (dataset.components().length > 0) {
          <div class="filter-field">
            <label i18n>Components</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All components"
              [value]="store.components()"
              (selectionChange)="onComponentsChange($event.value)"
            >
              @for (component of dataset.components(); track component) {
                <mat-option [value]="component">{{ component }}</mat-option>
              }
            </mat-select>
          </div>
        }

        <button
          mat-stroked-button
          type="button"
          class="clear-filters-btn"
          [disabled]="store.activeFiltersCount() === 0 && !store.term()"
          (click)="onCleanFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let item = dataset.eventsById().get(id);
        <div class="item-row">
          <div class="item-text">
            @if (item) {
              <span class="item-subtitle">{{ item.component }}</span>
            }
            <span class="item-title">{{ item?.event }}</span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsMetricComponent {
  protected readonly store = inject(EventsStore);
  protected readonly dataset = inject(DatasetStore);

  /**
   * Updates the selected component filter criteria.
   *
   * @param components Selected component identifiers.
   */
  protected onComponentsChange(components: string[]): void {
    this.store.setComponents(components);
  }

  /**
   * Resets active component and search filters.
   */
  protected onCleanFilters(): void {
    this.store.cleanFilters();
  }
}
