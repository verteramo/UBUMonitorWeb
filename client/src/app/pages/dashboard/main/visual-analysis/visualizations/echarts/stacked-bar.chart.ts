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
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NumberInputComponent } from '@shared/components/number-input.component';
import { TabularExportData } from '@shared/utils/export.util';
import * as echarts from 'echarts';
import { StackedBarDataset } from '../../queries/series.query';
import {
  ChartCanvasComponent,
  ChartCanvasControlsDirective,
} from '../chart-canvas/chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveCategoryAxis,
  resolveChartColors,
  resolveChartGrid,
  resolveChartLegend,
  resolveChartTitle,
  resolveValueAxis,
} from '../chart-canvas/chart-canvas.config';
import {
  ChartCanvasTooltipRenderer,
  ChartCanvasTooltipRow,
} from '../chart-canvas/chart-canvas.tooltip';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Stacked bar chart displaying per-user metric breakdowns across time intervals,
 * overlaid with filtered-cohort mean lines per metric and suggested Y-axis max scaling.
 */
@Component({
  selector: 'app-stacked-bar-chart',
  standalone: true,
  imports: [
    MatIconModule,
    MatTooltipModule,
    ChartCanvasComponent,
    ChartCanvasControlsDirective,
    NumberInputComponent,
  ],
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
  `,
  template: `
    <ng-template appChartCanvasControls>
      <div
        class="app-icon-group chart-icon-chip"
        role="group"
        i18n-aria-label="@@dashboard.stackedChartOptions"
        aria-label="Stacked chart options"
      >
        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="showMeanLines()"
          [attr.aria-pressed]="showMeanLines()"
          i18n-aria-label="@@common.toggleFilteredMeanLines"
          aria-label="Toggle filtered mean lines"
          i18n-matTooltip="@@common.toggleFilteredMeanLines"
          matTooltip="Toggle filtered mean lines"
          (click)="showMeanLines.set(!showMeanLines())"
        >
          <mat-icon aria-hidden="true">show_chart</mat-icon>
        </button>
      </div>

      <app-number-input
        [(value)]="maxScale"
        icon="vertical_align_top"
        [min]="1"
        [step]="1"
        [nullable]="true"
        i18n-placeholder="@@common.auto"
        placeholder="Auto"
        i18n-tooltip="@@common.suggestedMaxScale"
        tooltip="Suggested max scale"
        i18n-ariaLabel="@@common.suggestedMaxScale"
        ariaLabel="Suggested max scale"
      />
    </ng-template>

    <app-chart-canvas
      [option]="chartOption()"
      [(displayOptions)]="displayOptions"
      [exportData]="exportData()"
      (chartInit)="onChartInit($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StackedBarChartComponent {
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Stacked user metric series and filtered-cohort mean series. */
  readonly dataset = input.required<StackedBarDataset>();

  /** Number of selected metrics used to size the color palette. */
  readonly metricCount = input<number>(1);

  /** Optional suggested upper bound for the value axis. */
  readonly maxScale = model<number | null>(null);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the horizontal time/category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.time:Time`);

  /** Label for the numeric value axis. */
  readonly valueAxisTitle = input<string>($localize`:@@common.entries:Entries`);

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  protected readonly showMeanLines = signal<boolean>(true);
  private activeStackSeriesNames: string[] = [];
  private isDispatchingStackHover = false;

  /** Structured tabular projection of participant and mean series across time buckets. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { bucketLabels, userSeries, meanSeries } = this.dataset();
    const meanPrefix = $localize`:@@common.mean:Mean`;

    const headers = [$localize`:@@common.participant:Participant`, $localize`:@@dashboard.metric:Metric`, ...bucketLabels];
    const keys = ['participant', 'metric', ...bucketLabels];
    const rows: unknown[][] = [];

    for (const item of userSeries) {
      rows.push([item.userName, item.metricLabel, ...item.data]);
    }
    for (const mean of meanSeries) {
      rows.push([meanPrefix, mean.metricLabel, ...mean.data]);
    }

    return { headers, keys, rows };
  });

  /** Maps each bar series name to all series names belonging to the same stacked participant. */
  private readonly stackSeriesBySeriesName = computed<ReadonlyMap<string, readonly string[]>>(
    () => {
      const byUser = new Map<number, string[]>();
      for (const item of this.dataset().userSeries) {
        const seriesName = `${item.userName} · ${item.metricLabel}`;
        const list = byUser.get(item.userId);
        if (list) {
          list.push(seriesName);
        } else {
          byUser.set(item.userId, [seriesName]);
        }
      }

      const lookup = new Map<string, readonly string[]>();
      for (const group of byUser.values()) {
        for (const name of group) {
          lookup.set(name, group);
        }
      }
      return lookup;
    },
  );

  /**
   * Registers hover listeners on the ECharts instance so hovering any segment
   * highlights all stacked metric segments belonging to that participant.
   *
   * @param instance Initialized ECharts instance.
   */
  protected onChartInit(instance: echarts.ECharts): void {
    instance.on('mouseover', (params) => {
      if (this.isDispatchingStackHover || params.seriesType !== 'bar' || !params.seriesName) {
        return;
      }
      const group = this.stackSeriesBySeriesName().get(params.seriesName);
      if (!group || group.length <= 1) return;

      this.activeStackSeriesNames = [...group];
      this.isDispatchingStackHover = true;
      instance.dispatchAction({
        type: 'highlight',
        seriesName: this.activeStackSeriesNames,
        dataIndex: params.dataIndex,
      });
      this.isDispatchingStackHover = false;
    });

    instance.on('mouseout', (params) => {
      if (
        this.isDispatchingStackHover ||
        params.seriesType !== 'bar' ||
        this.activeStackSeriesNames.length === 0
      ) {
        return;
      }

      const toClear = this.activeStackSeriesNames;
      this.activeStackSeriesNames = [];
      this.isDispatchingStackHover = true;
      instance.dispatchAction({
        type: 'downplay',
        seriesName: toClear,
        dataIndex: params.dataIndex,
      });
      this.isDispatchingStackHover = false;
    });
  }

  /** Reactive ECharts option for stacked per-user bars and mean overlay lines. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { bucketLabels, userSeries, meanSeries } = this.dataset();
    const options = this.displayOptions();
    const includeMeans = this.showMeanLines();
    const totalColors = Math.max(this.metricCount(), 1);
    const colors = resolveChartColors(options, totalColors);
    const hasTitle = Boolean(this.title());

    const meanLegendPrefix = $localize`:@@common.mean:Mean`;
    const activeMeans = includeMeans ? meanSeries : [];
    const legendNames = activeMeans.map((m) => `${meanLegendPrefix} ${m.metricLabel}`);
    const showLegend = options.showLegend && legendNames.length > 0;

    const categoryAxis = resolveCategoryAxis({
      categories: bucketLabels,
      title: this.categoryAxisTitle(),
      showTitle: options.showAxisTitles,
      isHorizontalAxis: true,
    });

    const valueAxisBase = resolveValueAxis({
      title: this.valueAxisTitle(),
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: false,
    });

    const configuredMax = this.maxScale();
    const valueAxis =
      configuredMax !== null && configuredMax > 0
        ? { ...valueAxisBase, max: configuredMax }
        : valueAxisBase;

    const barRowsByUser = new Map<number, ChartCanvasTooltipRow[][]>();
    for (const item of userSeries) {
      let byBucket = barRowsByUser.get(item.userId);
      if (!byBucket) {
        byBucket = Array.from({ length: bucketLabels.length }, () => []);
        barRowsByUser.set(item.userId, byBucket);
      }

      const color = colors[item.colorIndex % colors.length];
      for (let bIdx = 0; bIdx < item.data.length; bIdx++) {
        const val = item.data[bIdx];
        if (!Number.isFinite(val) || val === 0) continue;
        byBucket[bIdx].push({
          marker: { color, shape: 'square' },
          label: item.metricLabel,
          value: Math.round(val * 100) / 100,
        });
      }
    }

    const series: echarts.SeriesOption[] = [];

    for (const mean of activeMeans) {
      const color = colors[mean.colorIndex % colors.length];
      const legendName = `${meanLegendPrefix} ${mean.metricLabel}`;

      series.push({
        name: legendName,
        type: 'line',
        z: 10,
        symbol: 'circle',
        symbolSize: 5,
        smooth: false,
        itemStyle: { color },
        lineStyle: { color, width: 2 },
        emphasis: { focus: 'series' },
        tooltip: {
          trigger: 'item',
          formatter: (raw: unknown) => {
            const entry = raw as { name?: string; value?: number };
            const val = Number(entry.value ?? 0);
            if (!Number.isFinite(val)) return '';

            return this.tooltipRenderer.render({
              title: entry.name ?? '',
              sections: [
                {
                  rows: [
                    {
                      marker: { color, shape: 'circle' },
                      label: legendName,
                      value: Math.round(val * 100) / 100,
                    },
                  ],
                },
              ],
            });
          },
        },
        data: mean.data,
      });
    }

    for (const item of userSeries) {
      const color = colors[item.colorIndex % colors.length];
      const userBuckets = barRowsByUser.get(item.userId);

      series.push({
        name: `${item.userName} · ${item.metricLabel}`,
        type: 'bar',
        stack: String(item.userId),
        barMaxWidth: 36,
        barGap: '15%',
        itemStyle: {
          color,
          opacity: 0.72,
          borderColor: color,
          borderWidth: 1,
        },
        emphasis: {
          focus: 'series',
          itemStyle: {
            opacity: 0.96,
          },
        },
        label: {
          show: options.showDataLabels,
          position: 'inside',
        },
        tooltip: {
          trigger: 'item',
          formatter: (raw: unknown) => {
            const entry = raw as { name?: string; dataIndex?: number };
            const bucketIdx = entry.dataIndex;
            if (bucketIdx === undefined) return '';

            const rows = userBuckets?.[bucketIdx] ?? [];
            if (rows.length === 0) return '';

            return this.tooltipRenderer.render({
              title: entry.name ?? '',
              subtitle: item.userName,
              sections: [{ rows }],
            });
          },
        },
        data: item.data,
      });
    }

    return {
      animationDurationUpdate: 260,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: { trigger: 'item' },
      legend: {
        show: showLegend,
        type: 'scroll',
        data: legendNames,
        ...resolveChartLegend(options.legendPosition, hasTitle),
      },
      grid: resolveChartGrid({
        legendPosition: options.legendPosition,
        showLegend,
        showAxisTitles: options.showAxisTitles,
        hasTitle,
        extraLegendSpace: 0,
      }),
      xAxis: categoryAxis,
      yAxis: valueAxis,
      series,
    };
  });
}
