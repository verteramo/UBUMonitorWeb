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
  viewChild,
} from '@angular/core';
import { NumberInputComponent } from '@shared/components/number-input.component';
import { TabularExportData } from '@shared/utils/export.util';
import * as echarts from 'echarts';
import { SessionDataset } from '../../queries/session.query';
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
 * Component
 ********************************************************************/

/**
 * Stacked bar chart estimating per-participant session duration in minutes across time buckets,
 * displaying average session duration and session count in tooltips and supporting configurable
 * session timeout (`60` min default) and suggested max scale.
 */
@Component({
  selector: 'app-session-chart',
  standalone: true,
  imports: [ChartCanvasComponent, ChartCanvasControlsDirective, NumberInputComponent],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    .session-timeout-input {
      --number-input-width: 76px;
    }
  `,
  template: `
    <ng-template appChartCanvasControls>
      <app-number-input
        class="session-timeout-input"
        [value]="sessionTimeoutMinutes()"
        (valueChange)="onTimeoutChange($event)"
        icon="timer"
        [min]="1"
        [step]="5"
        [nullable]="false"
        i18n-tooltip="@@dashboard.sessionTimeoutMinutes"
        tooltip="Session timeout (minutes)"
        i18n-ariaLabel="@@dashboard.sessionTimeoutInMinutes"
        ariaLabel="Session timeout in minutes"
      />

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
export class SessionChartComponent {
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Session duration metrics across time buckets per participant. */
  readonly dataset = input.required<SessionDataset>();

  /** Inactivity threshold in minutes used to split sessions. */
  readonly sessionTimeoutMinutes = model<number>(60);

  /** Optional suggested upper bound for the duration axis. */
  readonly maxScale = model<number | null>(null);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the horizontal time/category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.time:Time`);

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  /** Structured session duration, count, and average projection per participant and bucket. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { categories, series, sessionTimeoutMinutes } = this.dataset();
    const headers = [
      $localize`:@@common.participant:Participant`,
      this.categoryAxisTitle(),
      $localize`:@@dashboard.minutes:Minutes`,
      $localize`:@@common.sessions:Sessions`,
      $localize`:@@dashboard.averageMinutes:Average minutes`,
      $localize`:@@dashboard.timeoutMinutes:Timeout (minutes)`,
    ];
    const keys = [
      'participant',
      'bucket',
      'minutes',
      'sessionCount',
      'avgMinutes',
      'sessionTimeoutMinutes',
    ];
    const rows: unknown[][] = [];

    for (const entry of series) {
      for (let idx = 0; idx < categories.length; idx++) {
        const bucket = entry.buckets[idx];
        if (!bucket || (bucket.minutes === 0 && bucket.sessionCount === 0)) continue;
        rows.push([
          entry.label,
          categories[idx] ?? '',
          bucket.minutes,
          bucket.sessionCount,
          bucket.avgMinutes,
          sessionTimeoutMinutes,
        ]);
      }
    }

    return { headers, keys, rows };
  });

  /**
   * Updates the session timeout model when a valid positive minute value is entered.
   *
   * @param value New timeout value in minutes or `null`.
   */
  protected onTimeoutChange(value: number | null): void {
    if (value !== null && Number.isFinite(value) && value >= 1) {
      this.sessionTimeoutMinutes.set(Math.floor(value));
    }
  }

  /** Reactive ECharts option for stacked session duration bars. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { categories, series, sessionTimeoutMinutes } = this.dataset();
    const options = this.displayOptions();
    const suggestedMax = this.maxScale();
    const palette = resolveChartColors(options, Math.max(series.length, 1));
    const legendNames = series.map((s) => s.label);
    const showLegend = options.showLegend && legendNames.length > 0;
    const hasTitle = Boolean(this.title());

    const yAxisTitle = $localize`:@@dashboard.minutesTimeout:Minutes (timeout: ${sessionTimeoutMinutes})`;
    const valueAxisBase = resolveValueAxis({
      title: yAxisTitle,
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: false,
    });

    const valueAxis: echarts.YAXisComponentOption = {
      ...valueAxisBase,
      min: 0,
      ...(suggestedMax !== null && suggestedMax > 0 ? { max: suggestedMax } : {}),
    };

    const echartsSeries: echarts.SeriesOption[] = series.map((entry, idx) => {
      const color = palette[idx % palette.length];
      return {
        name: entry.label,
        type: 'bar',
        stack: 'sessions',
        barMaxWidth: 56,
        itemStyle: {
          color,
          opacity: 0.88,
        },
        emphasis: {
          focus: 'series',
        },
        data: entry.buckets.map((bucket) => ({
          value: bucket.minutes,
          sessionCount: bucket.sessionCount,
          avgMinutes: bucket.avgMinutes,
        })),
      };
    });

    const xAxis = resolveCategoryAxis({
      categories,
      title: this.categoryAxisTitle(),
      showTitle: options.showAxisTitles,
      isHorizontalAxis: true,
    }) as echarts.XAXisComponentOption;

    return {
      animationDurationUpdate: 220,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: {
        trigger: 'item',
        formatter: (raw: unknown) => {
          const item = raw as {
            name?: string;
            seriesName?: string;
            color?: string;
            data?: {
              value?: number;
              sessionCount?: number;
              avgMinutes?: number;
            };
          };
          const minutes = item.data?.value;
          if (minutes === undefined) return '';

          const avg = item.data?.avgMinutes ?? 0;
          const count = item.data?.sessionCount ?? 0;

          return this.tooltipRenderer.render({
            title: item.name ?? '',
            sections: [
              {
                rows: [
                  {
                    marker: { color: item.color ?? 'currentColor', shape: 'square' },
                    label: item.seriesName ?? '',
                    value: minutes,
                    suffix: `(avg: ${avg})`,
                  },
                  {
                    label: $localize`:@@common.sessions:Sessions`,
                    value: count,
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
      series: echartsSeries,
    };
  });
}
