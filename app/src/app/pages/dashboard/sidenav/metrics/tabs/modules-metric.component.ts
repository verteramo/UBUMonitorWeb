/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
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
 * Serializable domain filter state for course modules.
 */
type ModulesFilters = {
  sections: number[];
  types: string[];
  includeHidden: boolean;
  onlyCompleted: boolean;
};

const initialModulesFilters: ModulesFilters = {
  sections: [],
  types: [],
  includeHidden: false,
  onlyCompleted: false,
};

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
    menuFilterKeys: ['sections', 'types'],
    computeFiltersFn: ({ sections, types }) => ({
      sectionSet: new Set(sections()),
      typeSet: new Set(types()),
    }),
    predicateFn: (module, { sectionSet, typeSet, includeHidden, onlyCompleted }) =>
      (includeHidden() || module.isVisible) &&
      (!onlyCompleted() || module.completion > 0) &&
      (!sectionSet.size || sectionSet.has(module.sectionId)) &&
      (!typeSet.size || typeSet.has(module.type)),
  }),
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
        @let completedOnly = store.onlyCompleted();
        <button
          type="button"
          #completedTooltip="matTooltip"
          [class.active]="completedOnly"
          [attr.aria-pressed]="completedOnly"
          [attr.aria-label]="onlyCompletedLabel"
          [matTooltip]="onlyCompletedLabel"
          (click)="onToggleOnlyCompleted(completedTooltip)"
        >
          <mat-icon aria-hidden="true">task_alt</mat-icon>
        </button>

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

        @if (dataset.moduleTypes().length > 0) {
          <div class="filter-field">
            <label i18n>Types</label>
            <mat-select
              multiple
              i18n-placeholder
              placeholder="All types"
              [value]="store.types()"
              (selectionChange)="onTypesChange($event.value)"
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
          [disabled]="store.activeFiltersCount() === 0"
          (click)="onCleanFilters()"
          i18n
        >
          Clear filters
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let module = dataset.modulesById().get(id);
        <div class="item-row">
          @if (module?.picture) {
            <img
              class="item-icon"
              [src]="module!.picture"
              [alt]="module!.plural"
              [matTooltip]="module!.plural"
            />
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

  /**
   * Toggles filtering for modules with completion tracking enabled.
   *
   * @param tooltip Material tooltip instance attached to the completion button.
   */
  protected onToggleOnlyCompleted(tooltip: MatTooltip): void {
    this.store.setOnlyCompleted(!this.store.onlyCompleted());
    queueMicrotask(() => tooltip.show(0));
  }

  /**
   * Toggles visibility of hidden course modules and updates the tooltip text.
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
   * Updates the active module type filter values.
   *
   * @param types Selected module type keys.
   */
  protected onTypesChange(types: string[]): void {
    this.store.setTypes(types);
  }

  /**
   * Resets dropdown menu module filters back to their initial defaults.
   */
  protected onCleanFilters(): void {
    this.store.cleanFilters();
  }
}
