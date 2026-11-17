/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, inject, Signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTreeModule } from '@angular/material/tree';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import { FilterControlComponent } from '@shared/components/filter-control.component';
import StringItemComponent from '../records/components/string-item.component';

const Store = signalStore(
  withCollection({
    selectionKey: 'components',
    selectorFn: (dataset) => [...new Set(dataset.logs.map((log) => log.component))],
  }),
);

export interface CollectionStoreContract<Item> {
  term: Signal<string>;
  filteredItems: Signal<Item[]>;
  activeFiltersCount: Signal<number>;
  isCompleteSelection: Signal<boolean>;
  isPartialSelection: Signal<boolean>;
  setTerm: (value: string) => void;
  toggleItems: () => void;
}

@Component({
  selector: 'app-tab-logs-components',
  standalone: true,
  providers: [Store],
  imports: [
    FilterControlComponent,
    MatTreeModule,
    MatIconModule,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
    StringItemComponent,
  ],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }

    main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .virtual-viewport {
      flex: 1;
      width: 100%;
      min-height: 0;
    }
  `,
  template: `
    <header>
      <app-filter-control
        i18n-placeholder
        placeholder="Filter..."
        [checked]="store.isCompleteSelection()"
        [indeterminate]="store.isPartialSelection()"
        [badge]="store.activeFiltersCount()"
        [term]="store.term()"
        (termChange)="store.setTerm($event)"
        (toggleAll)="store.toggleItems()"
      />
    </header>

    <main>
      <cdk-virtual-scroll-viewport
        itemSize="40"
        minBufferPx="200"
        maxBufferPx="400"
        class="virtual-viewport"
      >
        <app-string-item
          *cdkVirtualFor="let component of store.filteredItems(); trackBy: trackByComponent"
          class="tree-item-content"
          [item]="component"
          [selected]="store.isSelected(component)"
          (toggle)="store.toggleItem($event)"
        />
      </cdk-virtual-scroll-viewport>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabLogsComponentsComponent {
  protected readonly store = inject(Store);

  protected readonly trackByComponent = (_index: number, component: string): string => component;
}
