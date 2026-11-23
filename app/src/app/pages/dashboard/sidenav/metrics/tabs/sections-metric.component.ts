/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import {
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';

/**
 * Serializable domain filter state for course sections.
 */
type SectionsFilters = {
  includeHidden: boolean;
};

const initialSectionsFilters: SectionsFilters = {
  includeHidden: false,
};

/**
 * Collection store managing course section selection and visibility filtering.
 */
export const SectionsStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:sections',
    itemsFn: (dataset) => dataset.sections,
    idFn: (section) => section.id,
    searchFn: (section) => section.name ?? $localize`Section ${section.id}`,
    filters: initialSectionsFilters,
    menuFilterKeys: [],
    predicateFn: (section, { includeHidden }) => includeHidden() || section.isVisible,
  }),
);

/**
 * Tab view for browsing, filtering, and selecting course sections.
 */
@Component({
  selector: 'app-sections-metric',
  imports: [
    MatIconModule,
    MatTooltipModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableActionsDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store">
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

      <ng-template filterableItem let-id>
        @let section = dataset.sectionsById().get(id);
        <div class="item-row">
          <div class="item-text">
            <span class="item-title" [class.hidden-item]="section && !section.isVisible">
              {{ store.labelsById().get(id) }}
            </span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionsMetricComponent {
  protected readonly store = inject(SectionsStore);
  protected readonly dataset = inject(DatasetStore);

  protected readonly showHiddenLabel = $localize`Show hidden sections`;
  protected readonly hideHiddenLabel = $localize`Hide hidden sections`;

  /**
   * Toggles visibility of hidden course sections and updates the tooltip text.
   *
   * @param tooltip Material tooltip instance attached to the visibility button.
   */
  protected onToggleIncludeHidden(tooltip: MatTooltip): void {
    this.store.setIncludeHidden(!this.store.includeHidden());
    queueMicrotask(() => tooltip.show(0));
  }
}
