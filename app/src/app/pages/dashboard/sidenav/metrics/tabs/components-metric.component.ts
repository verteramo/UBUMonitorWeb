/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import {
  FilterableCollectionComponent,
  FilterableItemDirective,
} from '@shared/components/filterable-collection.component';

/**
 * Collection store managing Moodle log component selection and search state.
 */
export const ComponentsStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:components',
    itemsFn: (dataset) => dataset.components,
    idFn: (component) => component,
    searchFn: (component) => component,
  }),
);

/**
 * Tab view for browsing and selecting Moodle log components.
 */
@Component({
  selector: 'app-components-metric',
  imports: [FilterableCollectionComponent, FilterableItemDirective],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store" i18n-placeholder placeholder="Filter components...">
      <ng-template filterableItem let-id>
        <div class="item-row">
          <span class="item-title">{{ id }}</span>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentsMetricComponent {
  protected readonly store = inject(ComponentsStore);
}
