/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DatasetStore } from '@core/stores/dataset.store';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore, withMethods, withProps } from '@ngrx/signals';
import {
  FilterableActionsDirective,
  FilterableCollectionComponent,
  FilterableItemDirective,
} from '@shared/components/filterable-collection.component';

const includeHidden = signal(false);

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
    predicateFn: (section) => includeHidden() || section.isVisible,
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
 * Tab view for browsing, filtering, and selecting course sections.
 */
@Component({
  selector: 'app-sections-metric',
  imports: [
    MatIconModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    FilterableActionsDirective,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" i18n-placeholder placeholder="Filter sections...">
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
}
