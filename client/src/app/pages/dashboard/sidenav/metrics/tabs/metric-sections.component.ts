/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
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
export const MetricSectionsStore = signalStore(
  withCollection({
    storageKey: 'metric-sections',
    itemMapFn: ({ sectionMap }) => sectionMap,
    labelFn: ({ id, name }) => name ?? $localize`:@@dashboard.section:Section ${id}`,
    filters: initialSectionsFilters,
    countableFilters: [],
    predicateFn: (section, { includeHidden }) => includeHidden() || section.isVisible,
  }),
);

/**
 * Tab view for browsing, filtering, and selecting course sections.
 */
@Component({
  selector: 'app-metric-sections',
  imports: [
    MatIconModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableActionsDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store">
      <ng-template filterableActions>
        <button
          type="button"
          i18n-aria-label="@@dashboard.includeHiddenSections"
          aria-label="Include hidden sections"
          [class.active]="store.includeHidden()"
          [attr.aria-pressed]="store.includeHidden()"
          (click)="store.setIncludeHidden(!store.includeHidden())"
        >
          <mat-icon aria-hidden="true">visibility_off</mat-icon>
        </button>
      </ng-template>

      <ng-template filterableItem let-id>
        @let section = store.itemMap().get(id);
        @let isHidden = !!section && !section.isVisible;
        <div class="item-row">
          @if (section) {
            <mat-icon class="item-icon" fontSet="material-icons-outlined" aria-hidden="true">
              {{ isHidden ? 'visibility_off' : 'visibility' }}
            </mat-icon>
          }
          <div class="item-text">
            <span class="item-title" [class.hidden-item]="isHidden">
              {{ store.labelMap().get(id) }}
            </span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricSectionsComponent {
  protected readonly store = inject(MetricSectionsStore);
}
