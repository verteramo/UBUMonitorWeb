/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, effect, inject, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { DatasetStore } from '@core/stores/dataset.store';
import {
  METRICS_CATEGORIES,
  MetricsCategory,
  MetricsStore,
} from '@pages/dashboard/sidenav/metrics/metrics.store';
import { ActivitiesMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/activities-metric.component';
import { ComponentsMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/components-metric.component';
import { EventsMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/events-metric.component';
import { GradesMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/grades-metric.component';
import { ModulesMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/modules-metric.component';
import { SectionsMetricComponent } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';
import { ExpansionPanelComponent } from '@shared/components/expansion-panel.component';

/**
 * Side panel orchestrating category navigation and rendering the active metric collection tab.
 */
@Component({
  selector: 'app-metrics-panel',
  imports: [
    ExpansionPanelComponent,
    MatIconModule,
    ComponentsMetricComponent,
    EventsMetricComponent,
    SectionsMetricComponent,
    ModulesMetricComponent,
    GradesMetricComponent,
    ActivitiesMetricComponent,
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

    .panel-count-badge {
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 44px 1px 44px;
      align-items: center;
      height: 22px;
      border-radius: var(--app-radius-sm);
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline-variant) 55%, transparent);
      background-color: color-mix(
        in srgb,
        var(--mat-sys-surface-container-lowest) 65%,
        transparent
      );
      font-size: 11px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      user-select: none;
      flex-shrink: 0;
    }

    .badge-divider {
      width: 1px;
      height: 12px;
      background-color: color-mix(in srgb, var(--mat-sys-on-surface-variant) 18%, transparent);
    }

    .badge-segment {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      height: 100%;
      padding: 0 6px;
      color: var(--mat-sys-on-surface-variant);

      mat-icon {
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
        flex-shrink: 0;
      }
    }

    .category-tabs {
      box-sizing: border-box;
      flex-shrink: 0;
      display: grid;
      grid-template-columns: repeat(var(--tab-count, 6), minmax(0, 1fr));
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--app-subbar-surface);
    }

    .category-tab {
      box-sizing: border-box;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      width: 100%;
      min-width: 0;
      height: 44px;
      padding: 4px 2px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      font-family: inherit;
      font-size: 10px;
      font-weight: 500;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        color 140ms ease,
        border-color 140ms ease;

      mat-icon {
        width: 18px;
        height: 18px;
        font-size: 18px;
        line-height: 18px;
      }

      .tab-label {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .selection-dot {
        position: absolute;
        top: 5px;
        right: 6px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: var(--mat-sys-primary);
      }

      &:hover {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 5%, transparent);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        border-bottom-color: var(--mat-sys-primary);
        color: var(--mat-sys-primary);
        font-weight: 600;
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: -2px;
      }
    }
  `,
  template: `
    <app-expansion-panel
      i18n-heading
      heading="Metrics"
      [subtitle]="metricsStore.currentCategory().label"
      [(expanded)]="expanded"
      [loading]="dataset.isLoading()"
    >
      <div headerExtra class="panel-count-badge" [attr.aria-label]="countsLabel()">
        <span class="badge-segment">
          <span>{{ visibleCount() }}</span>
          <mat-icon aria-hidden="true">visibility</mat-icon>
        </span>
        <span class="badge-divider" aria-hidden="true"></span>
        <span class="badge-segment">
          <span>{{ selectedCount() }}</span>
          <mat-icon aria-hidden="true">check_box</mat-icon>
        </span>
      </div>

      <main>
        @if (visibleCategories().length > 0) {
          <nav
            class="category-tabs"
            role="tablist"
            i18n-aria-label
            aria-label="Metrics categories"
            [style.--tab-count]="visibleCategories().length"
          >
            @for (cat of visibleCategories(); track cat.id) {
              <button
                type="button"
                role="tab"
                class="category-tab"
                [class.active]="metricsStore.category() === cat.id"
                [attr.aria-selected]="metricsStore.category() === cat.id"
                (click)="selectCategory(cat.id)"
              >
                <mat-icon aria-hidden="true">{{ cat.icon }}</mat-icon>
                <span class="tab-label">{{ cat.label }}</span>
                @if (collections[cat.id].hasSelection()) {
                  <span class="selection-dot" aria-hidden="true"></span>
                }
              </button>
            }
          </nav>

          @switch (metricsStore.category()) {
            @case ('components') {
              <app-components-metric />
            }
            @case ('events') {
              <app-events-metric />
            }
            @case ('sections') {
              <app-sections-metric />
            }
            @case ('modules') {
              <app-modules-metric />
            }
            @case ('grades') {
              <app-grades-metric />
            }
            @case ('activities') {
              <app-activities-metric />
            }
          }
        }
      </main>
    </app-expansion-panel>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricsPanelComponent {
  protected readonly metricsStore = inject(MetricsStore);
  protected readonly dataset = inject(DatasetStore);

  /** Indicates whether the side panel is expanded or collapsed. */
  readonly expanded = model.required<boolean>();

  protected readonly collections = this.metricsStore.collections;

  /** Only categories with non-empty collections are rendered as tabs. */
  protected readonly visibleCategories = computed(() =>
    METRICS_CATEGORIES.filter((cat) => this.collections[cat.id].filteredIds().length > 0),
  );

  /** Collection store corresponding to the currently active metrics category. */
  protected readonly activeCollection = computed(
    () => this.collections[this.metricsStore.category()],
  );

  protected readonly visibleCount = computed(() => this.activeCollection().filteredIds().length);
  protected readonly selectedCount = computed(() => this.activeCollection().selectedIds().length);
  protected readonly countsLabel = computed(
    () => $localize`Visible: ${this.visibleCount()} · Selected: ${this.selectedCount()}`,
  );

  constructor() {
    effect(() => {
      const visible = this.visibleCategories();
      const current = this.metricsStore.category();

      if (visible.length > 0 && !visible.some((cat) => cat.id === current)) {
        this.metricsStore.setCategory(visible[0].id);
      }
    });
  }

  /**
   * Switches the active metrics category tab.
   *
   * @param category Target metrics category identifier.
   */
  protected selectCategory(category: MetricsCategory): void {
    this.metricsStore.setCategory(category);
  }
}
