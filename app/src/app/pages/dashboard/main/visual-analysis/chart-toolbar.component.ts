/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { ChartDefinition, ChartGroups } from './config/charts.config';

@Component({
  selector: 'app-chart-toolbar',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule],
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    .toolbar-container {
      display: flex;
      align-items: stretch;
      flex-wrap: nowrap;
      gap: 8px;
      padding: 5px var(--app-island-padding);
      background-color: var(--app-subbar-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }

    .toolbar-group {
      display: flex;
      flex-direction: column;
      gap: 3px;
      flex-shrink: 0;
    }

    .toolbar-group--end {
      margin-left: auto;
      align-items: flex-end;
    }

    .group-label {
      padding-left: 3px;
      transition:
        color 140ms ease,
        opacity 140ms ease;

      &.active {
        color: var(--app-selection-accent);
        opacity: 1;
      }
    }

    .toolbar-group--end .group-label {
      padding-left: 0;
      padding-right: 3px;
    }

    .group-buttons {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .group-divider {
      width: 1px;
      align-self: stretch;
      margin: 2px;
      background-color: var(--mat-sys-outline-variant);
      flex-shrink: 0;
    }

    .chart-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 25px;
      padding: 0;
      box-sizing: border-box;
      border-radius: var(--app-radius-sm);
      border: 1px solid transparent;
      background-color: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        color 140ms ease,
        border-color 140ms ease;

      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }

      &:focus-visible {
        outline: 2px solid var(--app-selection-accent);
        outline-offset: 1px;
      }

      &:hover:not(.active) {
        background-color: var(--mat-sys-surface-container);
        border-color: var(--mat-sys-outline-variant);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--mat-sys-surface);
        border-color: var(--app-selection-border);
        color: var(--app-selection-accent);
      }
    }
  `,
  template: `
    <div class="toolbar-container" role="toolbar" i18n-aria-label aria-label="Chart visualizations">
      @for (group of toolbarGroups(); track group.id; let isLast = $last) {
        <div class="toolbar-group" role="group" [attr.aria-label]="group.label">
          <span class="app-eyebrow-label group-label" [class.active]="group.isActive">
            {{ group.label }}
          </span>

          <div class="group-buttons">
            @for (chart of group.options; track chart.id) {
              <button
                type="button"
                class="chart-btn"
                [class.active]="selectedChart() === chart.id"
                [attr.aria-pressed]="selectedChart() === chart.id"
                [attr.aria-label]="chart.label"
                [matTooltip]="chart.label"
                (click)="selectChart(chart.id)"
              >
                <mat-icon aria-hidden="true">{{ chart.icon }}</mat-icon>
              </button>
            }
          </div>
        </div>

        @if (!isLast) {
          <div class="group-divider" aria-hidden="true"></div>
        }
      }

      <div
        class="toolbar-group toolbar-group--end"
        role="group"
        i18n-aria-label
        aria-label="Selection scope"
      >
        <span class="app-eyebrow-label group-label" [class.active]="intersectVisible()" i18n>
          Scope
        </span>

        <div class="group-buttons">
          <button
            type="button"
            class="chart-btn"
            #scopeTooltip="matTooltip"
            [class.active]="intersectVisible()"
            [attr.aria-pressed]="intersectVisible()"
            [attr.aria-label]="intersectionTooltip()"
            [matTooltip]="intersectionTooltip()"
            (click)="toggleIntersection(scopeTooltip)"
          >
            <mat-icon aria-hidden="true">join_inner</mat-icon>
          </button>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartToolbarComponent {
  readonly availableCharts = input.required<readonly ChartDefinition[]>();
  readonly selectedChart = model.required<string>();
  readonly intersectVisible = model<boolean>(true);

  protected readonly intersectionTooltip = computed(() =>
    this.intersectVisible() ? $localize`Intersection enabled` : $localize`Intersection disabled`,
  );

  protected readonly toolbarGroups = computed(() => {
    const current = this.selectedChart();
    const charts = this.availableCharts();

    return ChartGroups.map((group) => {
      const options = charts.filter((chart) => chart.group === group.id);
      return {
        ...group,
        options,
        isActive: options.some((opt) => opt.id === current),
      };
    }).filter((group) => group.options.length > 0);
  });

  protected selectChart(chartId: string): void {
    this.selectedChart.set(chartId);
  }

  protected toggleIntersection(tooltip: MatTooltip): void {
    this.intersectVisible.update((active) => !active);
    queueMicrotask(() => tooltip.show(0));
  }
}
