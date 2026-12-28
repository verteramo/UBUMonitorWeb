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
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableFiltersDirective,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';
import { ModuleIconPipe } from '@shared/pipes/module-icon.pipe';
import { MetricSectionsStore } from './metric-sections.component';

/**
 * Serializable domain filter state for course modules.
 */
type ModulesFilters = {
  sectionIds: number[];
  types: string[];
  includeHidden: boolean;
  onlyCompleted: boolean;
};

const initialModulesFilters: ModulesFilters = {
  sectionIds: [],
  types: [],
  includeHidden: false,
  onlyCompleted: false,
};

/**
 * Collection store managing course module selection and multi-criteria filtering.
 */
export const MetricModulesStore = signalStore(
  withCollection({
    storageKey: 'metric-modules',
    itemMapFn: ({ moduleMap }) => moduleMap,
    labelFn: ({ name }) => name,
    filters: initialModulesFilters,
    countableFilters: ['sectionIds', 'types'],
    computeFiltersFn: ({ sectionIds, types }) => ({
      sectionIdSet: new Set(sectionIds()),
      typeSet: new Set(types()),
    }),
    predicateFn: (module, { sectionIdSet, typeSet, includeHidden, onlyCompleted }) =>
      (includeHidden() || module.isVisible) &&
      (!onlyCompleted() || module.completion > 0) &&
      (!sectionIdSet.size || sectionIdSet.has(module.sectionId)) &&
      (!typeSet.size || typeSet.has(module.type)),
  }),
);

/**
 * Tab view for browsing, filtering, and selecting course modules.
 */
@Component({
  selector: 'app-metric-modules',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableFiltersDirective,
    FilterableActionsDirective,
    ModuleIconPipe,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" [itemSize]="44">
      <ng-template filterableActions>
        <button
          type="button"
          i18n-aria-label="@@dashboard.showOnlyCompletedModules"
          aria-label="Show only completed modules"
          [class.active]="store.onlyCompleted()"
          [attr.aria-pressed]="store.onlyCompleted()"
          (click)="store.setOnlyCompleted(!store.onlyCompleted())"
        >
          <mat-icon aria-hidden="true">task_alt</mat-icon>
        </button>

        <button
          type="button"
          i18n-aria-label="@@dashboard.includeHiddenModules"
          aria-label="Include hidden modules"
          [class.active]="store.includeHidden()"
          [attr.aria-pressed]="store.includeHidden()"
          (click)="store.setIncludeHidden(!store.includeHidden())"
        >
          <mat-icon aria-hidden="true">visibility_off</mat-icon>
        </button>
      </ng-template>

      <ng-template filterableFilters>
        @if (dataset.sectionMap().size > 0) {
          <div class="filter-field">
            <label i18n="@@common.sections">Sections</label>
            <mat-select
              multiple
              i18n-placeholder="@@dashboard.allSections"
              placeholder="All sections"
              [value]="store.sectionIds()"
              (selectionChange)="onSectionsChange($event.value)"
            >
              @for (section of dataset.sectionMap().values(); track section.id) {
                <mat-option [value]="section.id">
                  {{ sectionsStore.labelMap().get(section.id) }}
                </mat-option>
              }
            </mat-select>
          </div>
        }

        @if (dataset.moduleTypes().length > 0) {
          <div class="filter-field">
            <label i18n="@@dashboard.types">Types</label>
            <mat-select
              multiple
              i18n-placeholder="@@dashboard.allTypes"
              placeholder="All types"
              [value]="store.types()"
              (selectionChange)="onTypesChange($event.value)"
            >
              @for (type of dataset.moduleTypes(); track type) {
                <mat-option [value]="type">{{ type }}</mat-option>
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
        >
          <span i18n="@@common.clearFilters">Clear filters</span>
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let module = store.itemMap().get(id);
        @let iconSrc = module?.type | moduleIcon;
        @let isHidden = !!module && !module.isVisible;
        @let isCompleted = !!module && module.completion > 0;
        <div class="item-row">
          @if (module) {
            @if (iconSrc && !failedIcons()[module.type]) {
              <img
                class="item-icon"
                [src]="iconSrc"
                [alt]="module.plural"
                (error)="markIconFailed(module.type)"
              />
            } @else {
              <mat-icon class="item-icon" fontSet="material-icons-outlined" aria-hidden="true">
                widgets
              </mat-icon>
            }
          }
          <div class="item-text">
            @if (module) {
              <span class="item-subtitle">
                {{ sectionsStore.labelMap().get(module.sectionId) }}
              </span>
            }
            <span class="item-title" [class.hidden-item]="isHidden">
              {{ module?.name }}
            </span>
          </div>
          @if (module) {
            <span class="item-indicators" aria-hidden="true">
              <mat-icon class="item-indicator" fontSet="material-icons-outlined">
                {{ isCompleted ? 'task_alt' : 'radio_button_unchecked' }}
              </mat-icon>
              <mat-icon class="item-indicator" fontSet="material-icons-outlined">
                {{ isHidden ? 'visibility_off' : 'visibility' }}
              </mat-icon>
            </span>
          }
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricModulesComponent {
  protected readonly store = inject(MetricModulesStore);
  protected readonly dataset = inject(DatasetStore);
  protected readonly sectionsStore = inject(MetricSectionsStore);
  protected readonly failedIcons = signal<Record<string, boolean>>({});

  protected markIconFailed(key: string): void {
    this.failedIcons.update((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  protected onSectionsChange(sectionIds: number[]): void {
    this.store.setSectionIds(sectionIds);
  }

  protected onTypesChange(types: string[]): void {
    this.store.setTypes(types);
  }

  protected onClearFilters(): void {
    this.store.clearFilters();
  }
}
