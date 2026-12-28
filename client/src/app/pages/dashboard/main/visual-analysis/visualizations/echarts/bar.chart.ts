/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  input,
  linkedSignal,
  model,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TabularExportData } from '@shared/utils/export.util';
import * as echarts from 'echarts';
import {
  ChartCanvasComponent,
  ChartCanvasControlsDirective,
} from '../chart-canvas/chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  EChartsTableDataset,
  resolveCategoryAxis,
  resolveChartColors,
  resolveChartGrid,
  resolveChartLegend,
  resolveChartTitle,
  resolveValueAxis,
} from '../chart-canvas/chart-canvas.config';

/*********************************************************************
 * Types
 ********************************************************************/

/* Bar orientation mode. */
export type BarChartOrientation = 'vertical' | 'horizontal';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Grouped bar chart visualization comparing cohorts across metrics or metrics across cohorts,
 * supporting orientation toggling and axis swapping via projected filterbar controls.
 */
@Component({
  selector: 'app-bar-chart',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule, ChartCanvasComponent, ChartCanvasControlsDirective],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    .chart-icon-chip {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 1.5px;
      height: 28px;
      padding: 2px 3px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--mat-sys-outline);
      background-color: var(--app-workspace-surface);
    }

    .horizontal-bar-icon {
      transform: rotate(90deg);
    }
  `,
  template: `
    <ng-template appChartCanvasControls>
      <div
        class="app-icon-group chart-icon-chip"
        role="group"
        i18n-aria-label="@@dashboard.barChartOptions"
        aria-label="Bar chart options"
      >
        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="isHorizontal()"
          [attr.aria-pressed]="isHorizontal()"
          i18n-aria-label="@@common.horizontal"
          aria-label="Horizontal"
          i18n-matTooltip="@@common.horizontal"
          matTooltip="Horizontal"
          (click)="toggleOrientation()"
        >
          <mat-icon class="horizontal-bar-icon" aria-hidden="true">bar_chart</mat-icon>
        </button>

        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="isSwapped()"
          [attr.aria-pressed]="isSwapped()"
          i18n-aria-label="@@common.swapAxes"
          aria-label="Swap axes"
          i18n-matTooltip="@@common.swapAxes"
          matTooltip="Swap axes"
          (click)="isSwapped.set(!isSwapped())"
        >
          <mat-icon aria-hidden="true">swap_horiz</mat-icon>
        </button>
      </div>
    </ng-template>

    <app-chart-canvas
      [option]="chartOption()"
      [(displayOptions)]="displayOptions"
      [exportData]="exportData()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChartComponent {
  /** Tabular dataset containing series names and row entries. */
  readonly dataset = input.required<EChartsTableDataset>();

  /** Initial flag swapping rows and columns across series and categories. */
  readonly swapAxes = input<boolean>(false);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.category:Category`);

  /** Label for the numeric value axis. */
  readonly valueAxisTitle = input<string>($localize`:@@common.entries:Entries`);

  /** Label for the series axis when categories and series are swapped. */
  readonly seriesAxisTitle = input<string>($localize`:@@common.cohort:Cohort`);

  /** Initial bar orientation (`'vertical'` or `'horizontal'`). */
  readonly orientation = input<BarChartOrientation>('vertical');

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  protected readonly isSwapped = linkedSignal(() => this.swapAxes());
  protected readonly currentOrientation = linkedSignal<BarChartOrientation>(() =>
    this.orientation(),
  );
  protected readonly isHorizontal = computed(() => this.currentOrientation() === 'horizontal');

  /** Structured tabular projection honoring current axis swapping for CSV/JSON export. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { seriesNames, source } = this.dataset();
    if (!this.isSwapped()) {
      return {
        headers: [this.categoryAxisTitle(), ...seriesNames],
        rows: source,
      };
    }

    const categories = source.map((row) => String(row[0] ?? ''));
    const rows = seriesNames.map((seriesName, sIdx) => [
      seriesName,
      ...source.map((row) => row[sIdx + 1] ?? 0),
    ]);
    return {
      headers: [this.seriesAxisTitle(), ...categories],
      rows,
    };
  });

  /** Reactive ECharts configuration derived from dataset, orientation, and display options. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { seriesNames, source } = this.dataset();
    const options = this.displayOptions();
    const swapped = this.isSwapped();
    const isHorizontal = this.isHorizontal();

    const activeSeriesNames = swapped ? source.map((row) => String(row[0] ?? '')) : seriesNames;
    const activeCategories = swapped ? seriesNames : source.map((row) => String(row[0] ?? ''));
    const colors = resolveChartColors(options, activeSeriesNames.length);
    const showLegend = options.showLegend && activeSeriesNames.length > 1;
    const hasTitle = Boolean(this.title());

    const categoryAxis = resolveCategoryAxis({
      categories: activeCategories,
      title: swapped ? this.seriesAxisTitle() : this.categoryAxisTitle(),
      showTitle: options.showAxisTitles,
      isHorizontalAxis: !isHorizontal,
    });

    const valueAxis = resolveValueAxis({
      title: this.valueAxisTitle(),
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: isHorizontal,
    });

    return {
      animationDurationUpdate: 260,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      dataset: {
        sourceHeader: true,
        source: [['category', ...seriesNames], ...source],
      },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        show: showLegend,
        type: 'scroll',
        ...resolveChartLegend(options.legendPosition, hasTitle),
      },
      grid: resolveChartGrid({
        legendPosition: options.legendPosition,
        showLegend,
        showAxisTitles: options.showAxisTitles,
        hasTitle,
        extraLegendSpace: 0,
      }),
      xAxis: isHorizontal ? valueAxis : categoryAxis,
      yAxis: isHorizontal ? { ...categoryAxis, inverse: true } : valueAxis,
      series: activeSeriesNames.map((name, index) => ({
        name,
        type: 'bar',
        seriesLayoutBy: swapped ? 'row' : 'column',
        barGap: '0%',
        barMaxWidth: 88,
        universalTransition: true,
        emphasis: { focus: 'series' },
        itemStyle: {
          color: colors[index % colors.length],
          borderRadius: isHorizontal ? [0, 3, 3, 0] : [3, 3, 0, 0],
        },
        label: {
          show: options.showDataLabels,
          position: isHorizontal ? 'right' : 'top',
        },
      })),
    };
  });

  /** Toggles bar orientation between vertical and horizontal. */
  protected toggleOrientation(): void {
    this.currentOrientation.update((current) =>
      current === 'vertical' ? 'horizontal' : 'vertical',
    );
  }
}
