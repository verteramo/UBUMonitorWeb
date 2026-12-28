/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  inject,
  input,
  model,
} from '@angular/core';
import { formatTimestampMs } from '@shared/utils/date.util';
import { TabularExportData, expandDetailedTimestampColumns } from '@shared/utils/export.util';
import * as echarts from 'echarts';
import { ScatterDataset } from '../../queries/series.query';
import { ChartCanvasComponent } from '../chart-canvas/chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveChartColors,
  resolveChartGrid,
  resolveChartLegend,
  resolveChartTitle,
} from '../chart-canvas/chart-canvas.config';
import { ChartCanvasTooltipRenderer } from '../chart-canvas/chart-canvas.tooltip';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Temporal scatter visualization displaying individual access events along a continuous
 * time X-axis against either participants (`Scatter`) or course elements (`ScatterUser`).
 */
@Component({
  selector: 'app-scatter-timeline-chart',
  standalone: true,
  imports: [ChartCanvasComponent],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }
  `,
  template: `
    <app-chart-canvas
      [option]="chartOption()"
      [(displayOptions)]="displayOptions"
      [exportData]="exportData()"
      [detailedExportData]="detailedExportData()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScatterTimelineChartComponent {
  private readonly locale = inject(LOCALE_ID);
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Scatter series and time axis bounds in milliseconds. */
  readonly dataset = input.required<ScatterDataset>();

  /** Vertical grouping mode (`'by-participant'` or `'by-element'`). */
  readonly mode = input<'by-participant' | 'by-element'>('by-participant');

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chronologically sorted scatter access events for structured CSV/JSON export. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const events = this.flattenedEvents();
    return {
      headers: [$localize`:@@common.participant:Participant`, $localize`:@@common.element:Element`, $localize`:@@common.time:Time`],
      keys: ['participant', 'element', 'timestamp'],
      rows: events.map((ev) => [
        ev.userName,
        ev.metricName,
        formatTimestampMs(ev.timestampMs, this.locale, 'datetime'),
      ]),
    };
  });

  /** Temporally expanded scatter access events (`Year`, `Month`, `Day`, `Hour`, `Minute`, `Second`). */
  protected readonly detailedExportData = computed<TabularExportData>(() => {
    const events = this.flattenedEvents();
    const baseData: TabularExportData = {
      headers: [$localize`:@@common.participant:Participant`, $localize`:@@common.element:Element`, $localize`:@@common.time:Time`],
      keys: ['participant', 'element', 'timestamp'],
      rows: events.map((ev) => [ev.userName, ev.metricName, ev.timestampMs]),
    };
    return expandDetailedTimestampColumns(baseData, 2, (tsMs) =>
      formatTimestampMs(tsMs, this.locale, 'datetime'),
    );
  });

  private readonly flattenedEvents = computed(() => {
    const all: { userName: string; metricName: string; timestampMs: number }[] = [];
    for (const entry of this.dataset().series) {
      for (const pt of entry.points) {
        all.push({
          userName: pt.userName,
          metricName: pt.metricName,
          timestampMs: pt.timestampMs,
        });
      }
    }
    all.sort((a, b) => a.timestampMs - b.timestampMs);
    return all;
  });

  /** Reactive ECharts option for the timeline scatter chart. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { yCategories, series, timeRangeMs } = this.dataset();
    const chartMode = this.mode();
    const options = this.displayOptions();
    const palette = resolveChartColors(options, Math.max(series.length, 1));
    const legendNames = series.map((s) => s.label);
    const showLegend = options.showLegend && legendNames.length > 0;
    const hasTitle = Boolean(this.title());

    const dateTimeFormatter = new Intl.DateTimeFormat(this.locale, {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const echartsSeries: echarts.SeriesOption[] = series.map((entry, idx) => {
      const color = palette[idx % palette.length];
      return {
        name: entry.label,
        type: 'scatter',
        symbol: 'circle',
        symbolSize: 6.5,
        itemStyle: {
          color,
          opacity: 0.9,
        },
        emphasis: {
          focus: 'series',
          scale: 1.35,
        },
        data: entry.points.map((pt) => ({
          value: [pt.timestampMs, pt.categoryIndex],
          userName: pt.userName,
          metricName: pt.metricName,
        })),
      };
    });

    return {
      animationDurationUpdate: 220,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: {
        trigger: 'item',
        formatter: (raw: unknown) => {
          const item = raw as {
            color?: string;
            data?: {
              value?: [number, number];
              userName?: string;
              metricName?: string;
            };
          };
          const tsMs = item.data?.value?.[0];
          if (tsMs === undefined) return '';

          const formattedDate = dateTimeFormatter.format(new Date(tsMs));
          const primary =
            chartMode === 'by-participant'
              ? (item.data?.metricName ?? '')
              : (item.data?.userName ?? '');
          const secondary =
            chartMode === 'by-participant'
              ? (item.data?.userName ?? '')
              : (item.data?.metricName ?? '');

          return this.tooltipRenderer.render({
            title: primary,
            titleMarker: { color: item.color ?? 'currentColor', shape: 'circle' },
            sections: [
              {
                rows: [{ label: secondary, value: formattedDate }],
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
      grid: {
        ...resolveChartGrid({
          legendPosition: options.legendPosition,
          showLegend,
          showAxisTitles: false,
          hasTitle,
          extraLegendSpace: 0,
        }),
        left: 8,
        right: 16,
        bottom: 24,
      },
      xAxis: {
        type: 'time',
        min: timeRangeMs[0],
        max: timeRangeMs[1],
        splitLine: { show: true },
        axisLabel: {
          rotate: 45,
          hideOverlap: true,
        },
      },
      yAxis: {
        type: 'category',
        data: yCategories,
        inverse: true,
        splitLine: { show: true },
        axisLabel: {
          interval: 0,
          margin: 10,
          overflow: 'truncate',
          ellipsis: '…',
          width: 150,
        },
      },
      series: echartsSeries,
    };
  });
}
