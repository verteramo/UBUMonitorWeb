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
import { signalStore, withMethods, withProps } from '@ngrx/signals';
import { SectionsStore } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';
import {
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection.component';

type ModulesFilters = {
  sections: number[];
  types: string[];
};

const initialModulesFilters: ModulesFilters = {
  sections: [],
  types: [],
};

const includeHidden = signal(false);
const onlyCompleted = signal(false);

/**
 * Collection store managing course module selection and multi-criteria filtering.
 */
export const ModulesStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:modules',
    itemsFn: (dataset) => dataset.modules,
    idFn: (module) => module.id,
    searchFn: (module) => module.name,
    filters: initialModulesFilters,
    computeFiltersFn: ({ sections, types }) => ({
      sectionSet: new Set(sections()),
      typeSet: new Set(types()),
    }),
    predicateFn: (module, { sectionSet, typeSet }) =>
      (includeHidden() || module.isVisible) &&
      (!onlyCompleted() || module.completion > 0) &&
      (!sectionSet.size || sectionSet.has(module.sectionId)) &&
      (!typeSet.size || typeSet.has(module.type)),
  }),
  withProps(() => ({
    includeHidden: includeHidden.asReadonly(),
    onlyCompleted: onlyCompleted.asReadonly(),
  })),
  withMethods(() => ({
    setIncludeHidden(value: boolean): void {
      includeHidden.set(value);
    },
    setOnlyCompleted(value: boolean): void {
      onlyCompleted.set(value);
    },
  })),
);

/**
 * Tab view for browsing, filtering, and selecting course modules.
 */
@Component({
  selector: 'app-modules-metric',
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
      placeholder="Filter modules..."
    >
      <ng-template filterableActions>
        @let completedOnly = store.onlyCompleted();
        <button
          type="button"
          [class.active]="completedOnly"
          [attr.aria-pressed]="completedOnly"
          [attr.aria-label]="onlyCompletedLabel"
          (click)="store.setOnlyCompleted(!completedOnly)"
        >
          <mat-icon aria-hidden="true">task_alt</mat-icon>
        </button>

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

        @if (dataset.moduleTypes().length > 0) {
          <div class="filter-field">
            <label i18n>Types</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All types"
              [value]="store.types()"
              (selectionChange)="store.setTypes($event.value)"
            >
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
          (click)="store.cleanFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let module = dataset.modulesById().get(id);
        <div class="item-row">
          @if (module?.picture) {
            <img class="item-icon" [src]="module!.picture" [alt]="module!.plural" />
          }
          <div class="item-text">
            @if (module) {
              <span class="item-subtitle">
                {{ sectionsStore.labelsById().get(module.sectionId) }}
              </span>
            }
            <span class="item-title" [class.hidden-item]="module && !module.isVisible">
              {{ module?.name }}
            </span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModulesMetricComponent {
  protected readonly store = inject(ModulesStore);
  protected readonly dataset = inject(DatasetStore);
  protected readonly sectionsStore = inject(SectionsStore);

  protected readonly onlyCompletedLabel = $localize`Only with completion`;
  protected readonly showHiddenLabel = $localize`Show hidden modules`;
  protected readonly hideHiddenLabel = $localize`Hide hidden modules`;
}
