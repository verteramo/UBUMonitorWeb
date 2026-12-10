/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import {
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';
import { ComponentIconPipe } from '@shared/pipes/component-icon.pipe';

type EventsFilters = {
  componentIds: number[];
};

const initialEventsFilters: EventsFilters = {
  componentIds: [],
};

/**
 * Collection store managing Moodle component-event pair selection and filtering.
 */
export const EventsStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:events',
    itemMapFn: ({ eventMap }) => eventMap,
    labelFn: ({ component, name }) => `${component.name} ${name}`,
    filters: initialEventsFilters,
    computeFiltersFn: ({ componentIds }) => ({
      componentIdSet: new Set(componentIds()),
    }),
    predicateFn: (item, { componentIdSet }) =>
      !componentIdSet.size || componentIdSet.has(item.component.id),
  }),
);

/**
 * Tab view for browsing, filtering, and selecting Moodle log events grouped with their component.
 */
@Component({
  selector: 'app-events-metric',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
    ComponentIconPipe,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" [itemSize]="44">
      <ng-template filterableFilters>
        @if (dataset.componentMap().size > 0) {
          <div class="filter-field">
            <label i18n>Components</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All components"
              [value]="store.componentIds()"
              (selectionChange)="onComponentsChange($event.value)"
            >
              @for (component of dataset.componentMap().values(); track component.id) {
                <mat-option [value]="component.id">{{ component.name }}</mat-option>
              }
            </mat-select>
          </div>
        }

        <button
          mat-stroked-button
          type="button"
          class="clear-filters-btn"
          [disabled]="store.activeFiltersCount() === 0 && !store.term()"
          (click)="onClearFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let item = store.itemMap().get(id);
        @let componentName = item?.component?.name ?? '';
        @let iconSrc = componentName | componentIcon;
        <div class="item-row">
          @if (item) {
            @if (iconSrc && !failedIcons()[componentName]) {
              <img
                class="item-icon"
                [src]="iconSrc"
                [alt]="componentName"
                (error)="markIconFailed(componentName)"
              />
            } @else {
              <mat-icon class="item-icon" fontSet="material-icons-outlined" aria-hidden="true">
                bolt
              </mat-icon>
            }
          }
          <div class="item-text">
            @if (item) {
              <span class="item-subtitle">{{ componentName }}</span>
            }
            <span class="item-title">{{ item?.name }}</span>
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
  protected readonly failedIcons = signal<Record<string, boolean>>({});

  protected markIconFailed(key: string): void {
    this.failedIcons.update((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  protected onComponentsChange(componentIds: number[]): void {
    this.store.setComponentIds(componentIds);
  }

  protected onClearFilters(): void {
    this.store.clearFilters();
  }
}
