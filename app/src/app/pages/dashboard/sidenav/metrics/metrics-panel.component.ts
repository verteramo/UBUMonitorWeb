/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { DatasetStore } from '@core/stores/dataset.store';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';
import { MenuComponent } from '@shared/components/menu.component';
import { RecordsPanelComponent } from './records-panel.component';

export const METRICS_CATEGORIES = [
  { id: 'records', icon: 'receipt_long', label: $localize`Records` },
  { id: 'grades', icon: 'grading', label: $localize`Grades` },
  { id: 'activities', icon: 'task_alt', label: $localize`Activities` },
] as const;

export type MetricsCategory = (typeof METRICS_CATEGORIES)[number]['id'];

/**
 * Metrics panel component displaying global or comparative indicators.
 */
@Component({
  selector: 'app-metrics-panel',
  standalone: true,
  imports: [
    ExpansionPanelComponent,
    MatIconModule,
    MatMenuModule,
    MenuComponent,
    RecordsPanelComponent,
  ],
  styles: `
    :host {
      display: contents;
    }

    main {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .category-trigger {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      flex-shrink: 0;
      width: 110px;
      height: 22px;
      padding: 0 4px 0 6px;
      border-radius: var(--app-radius-sm, 5px);
      border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
      background-color: color-mix(in srgb, currentColor 10%, transparent);
      color: inherit;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease;

      &:hover {
        background-color: color-mix(in srgb, currentColor 16%, transparent);
        border-color: color-mix(in srgb, currentColor 36%, transparent);
      }

      &:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 1px;
      }

      .category-icon {
        flex-shrink: 0;
        font-size: 13px;
        width: 13px;
        height: 13px;
      }

      .category-label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: left;
      }

      .chevron-icon {
        flex-shrink: 0;
        font-size: 14px;
        width: 14px;
        height: 14px;
        opacity: 0.85;
        transition: transform 160ms ease;
      }

      &.menu-open .chevron-icon {
        transform: rotate(180deg);
      }
    }

    .header-counter {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 3px;
      flex-shrink: 0;
      width: 42px;
      height: 22px;
      padding: 0 5px;
      border-radius: var(--app-radius-sm, 5px);
      border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
      background-color: color-mix(in srgb, currentColor 10%, transparent);
      color: inherit;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      user-select: none;

      mat-icon {
        flex-shrink: 0;
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
        opacity: 0.9;
      }

      .counter-value {
        flex: 1;
        min-width: 0;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .menu-item-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
    }

    .menu-item-left {
      display: inline-flex;
      align-items: center;
    }

    .menu-item-row .check-icon {
      font-size: 16px !important;
      width: 16px !important;
      height: 16px !important;
      margin: 0 !important;
      flex-shrink: 0;
    }

    .active-menu-item {
      color: var(--mat-sys-primary);
      font-weight: 600;

      mat-icon {
        color: var(--mat-sys-primary);
      }
    }
  `,
  template: `
    <app-expansion-panel
      i18n-title
      title="Metrics"
      [(expanded)]="expanded"
      [loading]="dataset.data.isLoading()"
    >
      <button
        headerExtra
        #categoryTrigger="matMenuTrigger"
        type="button"
        class="category-trigger"
        [class.menu-open]="categoryTrigger.menuOpen"
        [matMenuTriggerFor]="categoryMenu.menu()"
        (click)="$event.stopPropagation()"
      >
        <mat-icon class="category-icon">{{ currentCategory().icon }}</mat-icon>
        <span class="category-label">{{ currentCategory().label }}</span>
        <mat-icon class="chevron-icon">expand_more</mat-icon>
      </button>

      <span headerExtra class="header-counter" i18n-title title="Selected">
        <mat-icon aria-hidden="true">check_circle</mat-icon>
        <span class="counter-value">{{ selectedCount() }}</span>
      </span>

      <main>
        @switch (selectedCategory()) {
          @case ('records') {
            <app-records-panel />
          }
          @case ('grades') {}
          @case ('activities') {}
        }
      </main>
    </app-expansion-panel>

    <app-menu #categoryMenu xPosition="before">
      @for (category of categories; track category.id) {
        <button
          mat-menu-item
          [class.active-menu-item]="selectedCategory() === category.id"
          (click)="selectCategory(category.id)"
        >
          <span class="menu-item-row">
            <span class="menu-item-left">
              <mat-icon>{{ category.icon }}</mat-icon>
              <span>{{ category.label }}</span>
            </span>
            @if (selectedCategory() === category.id) {
              <mat-icon class="check-icon">check</mat-icon>
            }
          </span>
        </button>
      }
    </app-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricsPanelComponent {
  protected readonly dataset = inject(DatasetStore);
  protected readonly categories = METRICS_CATEGORIES;

  private readonly recordsPanel = viewChild(RecordsPanelComponent);

  /** Indicates whether the metrics panel is expanded or collapsed. */
  readonly expanded = model.required<boolean>();

  /** Currently selected metrics category. */
  readonly selectedCategory = model<MetricsCategory>('records');

  protected readonly currentCategory = computed(
    () => this.categories.find((cat) => cat.id === this.selectedCategory()) ?? this.categories[0],
  );

  protected readonly selectedCount = computed(() => {
    switch (this.selectedCategory()) {
      case 'records':
        return this.recordsPanel()?.selectedCount() ?? 0;
      case 'grades':
      case 'activities':
        return 0;
    }
  });

  protected selectCategory(categoryId: MetricsCategory): void {
    this.selectedCategory.set(categoryId);
    this.expanded.set(true);
  }
}
