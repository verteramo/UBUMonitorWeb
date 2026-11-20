/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore, withMethods, withProps } from '@ngrx/signals';
import { SectionsStore } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';
import {
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection.component';

type ActivitiesFilters = {
  sections: number[];
  types: string[];
};

const initialActivitiesFilters: ActivitiesFilters = {
  sections: [],
  types: [],
};

const includeHidden = signal(false);

/**
 * Collection store managing trackable course activity selection and filtering.
 */
export const ActivitiesStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:activities',
    itemsFn: (dataset) => computed(() => dataset.modules().filter((m) => m.completion > 0)),
    idFn: (module) => module.id,
    searchFn: (module) => module.name,
    filters: initialActivitiesFilters,
    computeFiltersFn: ({ sections, types }) => ({
      sectionSet: new Set(sections()),
      typeSet: new Set(types()),
    }),
    predicateFn: (module, { sectionSet, typeSet }) =>
      (includeHidden() || module.isVisible) &&
      (!sectionSet.size || sectionSet.has(module.sectionId)) &&
      (!typeSet.size || typeSet.has(module.type)),
  }),
  withProps(() => ({
    includeHidden: includeHidden.asReadonly(),
  })),
  withMethods(() => ({
    setIncludeHidden(value: boolean): void {
      includeHidden.set(value);
    },
  })),
);

/**
 * Tab view for browsing, filtering, and selecting trackable course activities.
 */
@Component({
  selector: 'app-activities-metric',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
    FilterableActionsDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection
      [store]="store"
      [itemSize]="44"
      i18n-placeholder
      placeholder="Filter activities..."
    >
      <ng-template filterableActions>
        @let showHidden = store.includeHidden();
        <button
          type="button"
          [class.active]="showHidden"
          [attr.aria-pressed]="showHidden"
          [attr.aria-label]="showHidden ? hideHiddenLabel : showHiddenLabel"
          (click)="store.setIncludeHidden(!showHidden)"
        >
          <mat-icon aria-hidden="true">{{ showHidden ? 'visibility' : 'visibility_off' }}</mat-icon>
        </button>
      </ng-template>

      <ng-template filterableFilters>
        @if (dataset.sections().length > 0) {
          <div class="filter-field">
            <label i18n>Sections</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All sections"
              [value]="store.sections()"
              (selectionChange)="store.setSections($event.value)"
            >
              @for (section of dataset.sections(); track section.id) {
                <mat-option [value]="section.id">
                  {{ sectionsStore.labelsById().get(section.id) }}
                </mat-option>
              }
            </mat-select>
          </div>
        }

        @if (activityTypes().length > 0) {
          <div class="filter-field">
            <label i18n>Types</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All types"
              [value]="store.types()"
              (selectionChange)="store.setTypes($event.value)"
            >
              @for (modType of activityTypes(); track modType.type) {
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
          (click)="store.cleanFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let activity = dataset.modulesById().get(id);
        <div class="item-row">
          @if (activity?.picture) {
            <img class="item-icon" [src]="activity!.picture" [alt]="activity!.plural" />
          }
          <div class="item-text">
            @if (activity) {
              <span class="item-subtitle">
                {{ sectionsStore.labelsById().get(activity.sectionId) }}
              </span>
            }
            <span class="item-title" [class.hidden-item]="activity && !activity.isVisible">
              {{ activity?.name }}
            </span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivitiesMetricComponent {
  protected readonly store = inject(ActivitiesStore);
  protected readonly dataset = inject(DatasetStore);
  protected readonly sectionsStore = inject(SectionsStore);

  protected readonly showHiddenLabel = $localize`Show hidden activities`;
  protected readonly hideHiddenLabel = $localize`Hide hidden activities`;

  /** Distinct activity module types sorted alphabetically by plural label. */
  protected readonly activityTypes = computed(() =>
    [
      ...new Map(
        this.store.items().map((m) => [m.type, { type: m.type, plural: m.plural }]),
      ).values(),
    ].sort((a, b) => a.plural.localeCompare(b.plural)),
  );
}
