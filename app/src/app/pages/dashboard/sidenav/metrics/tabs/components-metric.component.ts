/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';
import {
  FilterableCollectionComponent,
  FilterableItemDirective,
} from '@shared/components/filterable-collection/filterable-collection.component';
import { ComponentIconPipe } from '@shared/pipes/component-icon.pipe';

/**
 * Collection store managing Moodle log component selection and search state.
 */
export const ComponentsStore = signalStore(
  { providedIn: 'root' },
  withCollection({
    storageKey: 'metrics:components',
    itemMapFn: ({ componentMap }) => componentMap,
    labelFn: ({ name }) => name,
  }),
);

/**
 * Tab view for browsing and selecting Moodle log components.
 */
@Component({
  selector: 'app-components-metric',
  imports: [
    MatIconModule,
    FilterableCollectionComponent,
    FilterableItemDirective,
    ComponentIconPipe,
  ],
  styleUrl: '../metric-tab.scss',
  template: `
    <app-filterable-collection [store]="store">
      <ng-template filterableItem let-id>
        @let name = store.labelMap().get(id) ?? '';
        @let iconSrc = name | componentIcon;
        <div class="item-row">
          @if (iconSrc && !failedIcons()[name]) {
            <img class="item-icon" [src]="iconSrc" [alt]="name" (error)="markIconFailed(name)" />
          } @else {
            <mat-icon class="item-icon" fontSet="material-icons-outlined" aria-hidden="true">
              extension
            </mat-icon>
          }
          <div class="item-text">
            <span class="item-title">{{ name }}</span>
          </div>
        </div>
      </ng-template>
    </app-filterable-collection>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComponentsMetricComponent {
  protected readonly store = inject(ComponentsStore);
  protected readonly failedIcons = signal<Record<string, boolean>>({});

  protected markIconFailed(key: string): void {
    this.failedIcons.update((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }
}
