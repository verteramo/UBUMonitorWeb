/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MenuComponent } from '@shared/components/menu.component';

export const CHART_OPTIONS = [
  { id: 'table', group: 'data', icon: 'table_chart', label: $localize`Table` },
  { id: 'total', group: 'summary', icon: 'bar_chart', label: $localize`Total` },
  { id: 'stacked-bar', group: 'summary', icon: 'stacked_bar_chart', label: $localize`Stacked Bar` },
  { id: 'heatmap', group: 'summary', icon: 'grid_on', label: $localize`Heatmap` },
  {
    id: 'boxplot-elem',
    group: 'distribution',
    icon: 'candlestick_chart',
    label: $localize`Boxplot Elem.`,
  },
  { id: 'violin-elem', group: 'distribution', icon: 'graphic_eq', label: $localize`Violin Elem.` },
  {
    id: 'boxplot-time',
    group: 'distribution',
    icon: 'candlestick_chart',
    label: $localize`Boxplot Time`,
  },
  { id: 'violin-time', group: 'distribution', icon: 'graphic_eq', label: $localize`Violin Time` },
  { id: 'cumulative', group: 'trend', icon: 'show_chart', label: $localize`Cumulative` },
  {
    id: 'relative-cumulative',
    group: 'trend',
    icon: 'stacked_line_chart',
    label: $localize`Rel. Cumulative`,
  },
  { id: 'session', group: 'trend', icon: 'schedule', label: $localize`Session` },
  { id: 'scatter', group: 'scatter', icon: 'scatter_plot', label: $localize`Scatter` },
  { id: 'user-scatter', group: 'scatter', icon: 'bubble_chart', label: $localize`User Scatter` },
] as const;

export type ChartType = (typeof CHART_OPTIONS)[number]['id'];

type ChartGroupId = (typeof CHART_OPTIONS)[number]['group'];

interface ChartGroupDef {
  id: ChartGroupId;
  label: string;
}

const CHART_GROUPS: ChartGroupDef[] = [
  { id: 'data', label: $localize`Data` },
  { id: 'summary', label: $localize`Comparison` },
  { id: 'distribution', label: $localize`Distribution` },
  { id: 'trend', label: $localize`Trend` },
  { id: 'scatter', label: $localize`Scatter` },
];

@Component({
  selector: 'app-chart-toolbar',
  standalone: true,
  imports: [MatIconModule, MatMenuModule, MenuComponent],
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    .toolbar-container {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      padding: 8px var(--app-island-padding);
      background-color: var(--app-subbar-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }

    .group-field {
      display: flex;
      flex-direction: column;
      gap: 2px;
      width: 158px;
      flex-shrink: 0;

      &.single-option {
        width: 120px;
      }
    }

    .group-label {
      padding-left: 2px;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--mat-sys-on-surface-variant);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: color 140ms ease;

      &.active {
        color: var(--mat-sys-primary);
      }
    }

    .selector-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      width: 100%;
      height: 30px;
      padding: 0 8px;
      box-sizing: border-box;
      border-radius: var(--app-radius, 6px);
      border: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface-variant);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        color 140ms ease,
        border-color 140ms ease,
        box-shadow 140ms ease;

      .box-content {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1;
      }

      .chart-icon {
        flex-shrink: 0;
        font-size: 16px;
        width: 16px;
        height: 16px;
      }

      .chart-name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: left;
      }

      .chevron-icon {
        flex-shrink: 0;
        font-size: 16px;
        width: 16px;
        height: 16px;
        opacity: 0.7;
        transition: transform 160ms ease;
      }

      &.menu-open .chevron-icon {
        transform: rotate(180deg);
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 1px;
      }

      &:hover:not(.active) {
        background-color: var(--mat-sys-surface-container-low);
        border-color: var(--mat-sys-outline);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--mat-sys-primary-container);
        border-color: var(--mat-sys-primary);
        color: var(--mat-sys-on-primary-container);
        font-weight: 600;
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
    <div class="toolbar-container">
      @for (group of groupedOptions(); track group.id) {
        <div class="group-field" [class.single-option]="group.options.length === 1">
          <span class="group-label" [class.active]="group.isActive">
            {{ group.label }}
          </span>

          @if (group.options.length === 1) {
            <button
              type="button"
              class="selector-box"
              [class.active]="group.isActive"
              (click)="selectChart(group.currentOption.id)"
            >
              <span class="box-content">
                <mat-icon class="chart-icon">{{ group.currentOption.icon }}</mat-icon>
                <span class="chart-name">{{ group.currentOption.label }}</span>
              </span>
            </button>
          } @else {
            <button
              #menuTrigger="matMenuTrigger"
              type="button"
              class="selector-box"
              [class.active]="group.isActive"
              [class.menu-open]="menuTrigger.menuOpen"
              [matMenuTriggerFor]="groupMenu.menu()"
            >
              <span class="box-content">
                <mat-icon class="chart-icon">{{ group.currentOption.icon }}</mat-icon>
                <span class="chart-name">{{ group.currentOption.label }}</span>
              </span>
              <mat-icon class="chevron-icon">expand_more</mat-icon>
            </button>

            <app-menu #groupMenu>
              @for (chart of group.options; track chart.id) {
                <button
                  mat-menu-item
                  [class.active-menu-item]="selectedChart() === chart.id"
                  (click)="selectChart(chart.id)"
                >
                  <span class="menu-item-row">
                    <span class="menu-item-left">
                      <mat-icon>{{ chart.icon }}</mat-icon>
                      <span>{{ chart.label }}</span>
                    </span>
                    @if (selectedChart() === chart.id) {
                      <mat-icon class="check-icon">check</mat-icon>
                    }
                  </span>
                </button>
              }
            </app-menu>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartToolbarComponent {
  readonly selectedChart = model<ChartType>('table');

  private readonly lastChartByGroup = signal<Record<ChartGroupId, ChartType>>({
    data: 'table',
    summary: 'total',
    distribution: 'boxplot-elem',
    trend: 'cumulative',
    scatter: 'scatter',
  });

  readonly groupedOptions = computed(() => {
    const current = this.selectedChart();
    const remembered = this.lastChartByGroup();

    return CHART_GROUPS.map((group) => {
      const options = CHART_OPTIONS.filter((opt) => opt.group === group.id);
      const activeOption = options.find((opt) => opt.id === current) ?? null;
      const currentOption =
        activeOption ?? options.find((opt) => opt.id === remembered[group.id]) ?? options[0];

      return {
        ...group,
        options,
        isActive: activeOption !== null,
        currentOption,
      };
    });
  });

  selectChart(chartId: ChartType): void {
    const group = CHART_OPTIONS.find((opt) => opt.id === chartId)?.group;
    if (group) {
      this.lastChartByGroup.update((prev) => ({ ...prev, [group]: chartId }));
    }
    this.selectedChart.set(chartId);
  }
}
