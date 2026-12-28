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
import { CumulativeLineDataset, CumulativeSeries } from '../../queries/series.query';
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
import { ChartCanvasTooltipRenderer } from '../chart-canvas/chart-canvas.tooltip';

/*********************************************************************
 * Constants
 ********************************************************************/

const ZERO_REFERENCE_COLOR = '#d32f2f';
const FILTERED_MEAN_COLOR = '#1e293b';
const SELECTED_MEAN_COLOR = '#0284c7';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Cumulative line chart supporting both absolute cumulative trajectories (`CumLine`,
 * with dashed cohort mean reference lines) and mean-centered relative trajectories
 * (`MeanDiff`, with a red dashed reference line at `y = 0`).
 */
@Component({
  selector: 'app-cumulative-line-chart',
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
      @if (mode() === 'absolute') {
        <div
          class="app-icon-group chart-icon-chip"
          role="group"
          i18n-aria-label="@@dashboard.cumulativeChartOptions"
          aria-label="Cumulative chart options"
        >
          <button
            type="button"
            class="filterbar-toggle"
            [class.active]="showMeanLines()"
            [attr.aria-pressed]="showMeanLines()"
            i18n-aria-label="@@dashboard.toggleMeanReferenceLines"
            aria-label="Toggle mean reference lines"
            i18n-matTooltip="@@dashboard.toggleMeanLines"
            matTooltip="Toggle mean lines"
            (click)="showMeanLines.set(!showMeanLines())"
          >
            <mat-icon aria-hidden="true">horizontal_rule</mat-icon>
          </button>
        </div>
      }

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
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CumulativeLineChartComponent {
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Cumulative series and optional mean reference series. */
  readonly dataset = input.required<CumulativeLineDataset>();

  /** Trajectory display mode (`'absolute'` or `'relative'`). */
  readonly mode = input<'absolute' | 'relative'>('absolute');

  /** Optional suggested upper bound for the value axis. */
  readonly maxScale = model<number | null>(null);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the time/category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.time:Time`);

  /** Label for the numeric value axis. */
  readonly valueAxisTitle = input<string>($localize`:@@common.entries:Entries`);

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  protected readonly showMeanLines = signal<boolean>(true);

  /** Tabular trajectory matrix across time buckets for CSV and JSON export. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { categories, participantSeries, filteredMeanSeries, selectedMeanSeries } =
      this.dataset();
    const allSeries: CumulativeSeries[] = [...participantSeries];

    if (this.mode() === 'absolute') {
      if (filteredMeanSeries) allSeries.push(filteredMeanSeries);
      if (selectedMeanSeries) allSeries.push(selectedMeanSeries);
    }

    return {
      headers: [$localize`:@@dashboard.series:Series`, ...categories],
      keys: ['series', ...categories],
      rows: allSeries.map((s) => [s.label, ...s.values]),
    };
  });

  /** Reactive ECharts option for absolute or relative cumulative line series. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const {
      categories,
      participantSeries,
      filteredMeanSeries,
      selectedMeanSeries,
      maxAbsoluteValue,
    } = this.dataset();
    const chartMode = this.mode();
    const options = this.displayOptions();
    const suggestedMax = this.maxScale();
    const includeMeans = chartMode === 'absolute' && this.showMeanLines();

    const activeMeanSeries: CumulativeSeries[] = [];
    if (includeMeans && filteredMeanSeries) {
      activeMeanSeries.push(filteredMeanSeries);
    }
    if (includeMeans && selectedMeanSeries) {
      activeMeanSeries.push(selectedMeanSeries);
    }

    const palette = resolveChartColors(options, Math.max(participantSeries.length, 1));
    const legendNames = [
      ...participantSeries.map((s) => s.label),
      ...activeMeanSeries.map((s) => s.label),
    ];

    const showLegend = options.showLegend && legendNames.length > 0;
    const hasTitle = Boolean(this.title());

    const valueAxisBase = resolveValueAxis({
      title: this.valueAxisTitle(),
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: false,
    });

    const upperBound =
      suggestedMax !== null && suggestedMax > 0
        ? Math.ceil(suggestedMax * 1.1)
        : maxAbsoluteValue > 0
          ? Math.ceil(maxAbsoluteValue * 1.1)
          : undefined;

    const valueAxis: echarts.YAXisComponentOption =
      chartMode === 'relative'
        ? {
            ...valueAxisBase,
            min: upperBound !== undefined ? -upperBound : undefined,
            max: upperBound,
          }
        : {
            ...valueAxisBase,
            min: 0,
            ...(suggestedMax !== null && suggestedMax > 0 ? { max: upperBound } : {}),
          };

    const series: echarts.SeriesOption[] = participantSeries.map((entry, idx) => {
      const color = palette[idx % palette.length];
      const isFirstRelativeSeries = chartMode === 'relative' && idx === 0;

      return {
        name: entry.label,
        type: 'line',
        data: [...entry.values],
        showSymbol: true,
        symbol: 'circle',
        symbolSize: 5,
        smooth: false,
        itemStyle: { color },
        lineStyle: { width: 1.75, color },
        emphasis: {
          focus: 'series',
          lineStyle: { width: 2.75 },
        },
        ...(isFirstRelativeSeries
          ? {
              markLine: {
                silent: true,
                symbol: ['none', 'none'],
                label: { show: false },
                lineStyle: {
                  color: ZERO_REFERENCE_COLOR,
                  type: 'dashed',
                  width: 1.8,
                },
                data: [{ yAxis: 0 }],
              },
            }
          : {}),
      };
    });

    if (chartMode === 'relative' && series.length === 0) {
      series.push({
        name: $localize`:@@dashboard.meanReference:Mean reference`,
        type: 'line',
        data: [],
        silent: true,
        markLine: {
          silent: true,
          symbol: ['none', 'none'],
          label: { show: false },
          lineStyle: {
            color: ZERO_REFERENCE_COLOR,
            type: 'dashed',
            width: 1.8,
          },
          data: [{ yAxis: 0 }],
        },
      });
    }

    for (const meanEntry of activeMeanSeries) {
      const color = meanEntry.kind === 'filteredMean' ? FILTERED_MEAN_COLOR : SELECTED_MEAN_COLOR;
      series.push({
        name: meanEntry.label,
        type: 'line',
        data: [...meanEntry.values],
        showSymbol: true,
        symbol: 'circle',
        symbolSize: 5,
        smooth: false,
        z: 6,
        itemStyle: { color },
        lineStyle: {
          width: 2,
          type: 'dashed',
          color,
        },
        emphasis: {
          focus: 'series',
          lineStyle: { width: 3 },
        },
      });
    }

    const xAxis = {
      ...resolveCategoryAxis({
        categories,
        title: this.categoryAxisTitle(),
        showTitle: options.showAxisTitles,
        isHorizontalAxis: true,
      }),
      boundaryGap: false,
    } as echarts.XAXisComponentOption;

    return {
      animationDurationUpdate: 220,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: {
        trigger: 'item',
        formatter: (raw: unknown) => {
          const item = raw as {
            seriesName?: string;
            name?: string;
            value?: number;
            color?: string;
          };
          if (item.value === undefined) return '';

          return this.tooltipRenderer.render({
            title: item.name ?? '',
            sections: [
              {
                rows: [
                  {
                    marker: { color: item.color ?? 'currentColor', shape: 'circle' },
                    label: item.seriesName ?? '',
                    value: item.value,
                  },
                ],
              },
            ],
          });
        },
      },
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
      xAxis,
      yAxis: valueAxis,
      series,
    };
  });
}
