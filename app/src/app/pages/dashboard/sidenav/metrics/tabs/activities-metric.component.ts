/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import { SectionsStore } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';
import {
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';

/**
 * Serializable domain filter state for trackable course activities.
 */
type ActivitiesFilters = {
  sections: number[];
  types: string[];
  includeHidden: boolean;
};

const initialActivitiesFilters: ActivitiesFilters = {
  sections: [],
  types: [],
  includeHidden: false,
};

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
    menuFilterKeys: ['sections', 'types'],
    computeFiltersFn: ({ sections, types }) => ({
      sectionSet: new Set(sections()),
      typeSet: new Set(types()),
    }),
    predicateFn: (module, { sectionSet, typeSet, includeHidden }) =>
      (includeHidden() || module.isVisible) &&
      (!sectionSet.size || sectionSet.has(module.sectionId)) &&
      (!typeSet.size || typeSet.has(module.type)),
  }),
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
    MatTooltipModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
    FilterableActionsDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" [itemSize]="44">
      <ng-template filterableActions>
        @let showHidden = store.includeHidden();
        @let hiddenLabel = showHidden ? hideHiddenLabel : showHiddenLabel;
        <button
          type="button"
          #hiddenTooltip="matTooltip"
          [class.active]="showHidden"
          [attr.aria-pressed]="showHidden"
          [attr.aria-label]="hiddenLabel"
          [matTooltip]="hiddenLabel"
          (click)="onToggleIncludeHidden(hiddenTooltip)"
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
              (selectionChange)="onSectionsChange($event.value)"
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
              (selectionChange)="onTypesChange($event.value)"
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
          [disabled]="store.activeFiltersCount() === 0"
          (click)="onCleanFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let activity = dataset.modulesById().get(id);
        <div class="item-row">
          @if (activity?.picture) {
            <img
              class="item-icon"
              [src]="activity!.picture"
              [alt]="activity!.plural"
              [matTooltip]="activity!.plural"
            />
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

  /**
   * Toggles visibility of hidden course activities and updates the tooltip text.
   *
   * @param tooltip Material tooltip instance attached to the visibility button.
   */
  protected onToggleIncludeHidden(tooltip: MatTooltip): void {
    this.store.setIncludeHidden(!this.store.includeHidden());
    queueMicrotask(() => tooltip.show(0));
  }

  /**
   * Updates the active section filter values.
   *
   * @param sections Selected section identifiers.
   */
  protected onSectionsChange(sections: number[]): void {
    this.store.setSections(sections);
  }

  /**
   * Updates the active activity type filter values.
   *
   * @param types Selected activity type keys.
   */
  protected onTypesChange(types: string[]): void {
    this.store.setTypes(types);
  }

  /**
   * Resets dropdown menu activity filters back to their initial defaults.
   */
  protected onCleanFilters(): void {
    this.store.cleanFilters();
  }
}
