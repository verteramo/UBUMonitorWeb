/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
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

type GradesFilters = {
  type: string | null;
};

const initialGradesFilters: GradesFilters = {
  type: null,
};

/**
 * Collection store managing grade item selection and module type filtering.
 */
export const GradesStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:grades',
    itemsFn: () => computed(() => [] as { id: number; name: string; type: string }[]),
    idFn: (grade) => grade.id,
    searchFn: (grade) => grade.name,
    filters: initialGradesFilters,
    predicateFn: (grade, { type }) => !type() || grade.type === type(),
  }),
);

/**
 * Tab view for browsing, filtering, and selecting course grade items.
 */
@Component({
  selector: 'app-grades-metric',
  imports: [
    MatButtonModule,
    MatSelectModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store">
      <ng-template filterableFilters>
        @if (dataset.moduleTypes().length > 0) {
          <div class="filter-field">
            <label i18n>Type</label>
            <mat-select
              i18n-placeholder
              placeholder="All types"
              [value]="store.type()"
              (selectionChange)="onTypeChange($event.value)"
            >
              <mat-option [value]="null" i18n>All</mat-option>
              @for (modType of dataset.moduleTypes(); track modType.type) {
                <mat-option [value]="modType.type">{{ modType.plural }}</mat-option>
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
        <div class="item-row">
          <span class="item-title">{{ store.labelsById().get(id) }}</span>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GradesMetricComponent {
  protected readonly store = inject(GradesStore);
  protected readonly dataset = inject(DatasetStore);

  /**
   * Updates the selected grade item type filter.
   *
   * @param type Grade item type or `null`.
   */
  protected onTypeChange(type: string | null): void {
    this.store.setType(type);
  }

  /**
   * Resets active grade filters.
   */
  protected onCleanFilters(): void {
    this.store.cleanFilters();
  }
}
