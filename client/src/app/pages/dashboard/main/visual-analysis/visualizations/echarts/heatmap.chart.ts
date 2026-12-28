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
import { HeatmapDataset } from '../../queries/series.query';
import {
  ChartCanvasComponent,
  ChartCanvasControlsDirective,
} from '../chart-canvas/chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveCategoryAxis,
  resolveChartTitle,
} from '../chart-canvas/chart-canvas.config';
import { ChartCanvasTooltipRenderer } from '../chart-canvas/chart-canvas.tooltip';

/*********************************************************************
 * Constants & Types
 ********************************************************************/

const HEATMAP_INTERVAL_COLORS = {
  zero: '#f08080',
  first: '#f3e7bd',
  second: '#f7ec26',
  third: '#b5f03a',
  fourth: '#2ee63e',
  moreMax: '#4bb543',
} as const;

type VisualMapPiece = {
  min?: number;
  max?: number;
  gt?: number;
  lte?: number;
  value?: number;
  label: string;
  color: string;
};

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Builds discrete piecewise intervals for the heatmap visual map based on `effectiveMax`.
 *
 * @param effectiveMax Upper value used to compute quartile intervals.
 * @returns Ordered piecewise legend intervals.
 */
function buildHeatmapPieces(effectiveMax: number): VisualMapPiece[] {
  const safeMax = Math.max(1, Math.round(effectiveMax));
  const q1 = Math.max(1, Math.round(safeMax * 0.25));
  const q2 = Math.max(q1 + 1, Math.round(safeMax * 0.5));
  const q3 = Math.max(q2 + 1, Math.round(safeMax * 0.75));
  const q4 = Math.max(q3 + 1, safeMax);

  return [
    {
      value: 0,
      label: '0',
      color: HEATMAP_INTERVAL_COLORS.zero,
    },
    {
      min: 1,
      max: q1,
      label: `1 - ${q1}`,
      color: HEATMAP_INTERVAL_COLORS.first,
    },
    {
      gt: q1,
      lte: q2,
      label: `${q1} - ${q2}`,
      color: HEATMAP_INTERVAL_COLORS.second,
    },
    {
      gt: q2,
      lte: q3,
      label: `${q2} - ${q3}`,
      color: HEATMAP_INTERVAL_COLORS.third,
    },
    {
      gt: q3,
      lte: q4,
      label: `${q3} - ${q4}`,
      color: HEATMAP_INTERVAL_COLORS.fourth,
    },
    {
      gt: q4,
      label: `+${q4 + 1}`,
      color: HEATMAP_INTERVAL_COLORS.moreMax,
    },
  ];
}

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Participant × Time Heatmap visualization with red-to-green discrete intensity intervals,
 * interactive interval highlighting via the top piecewise legend, and dynamic `maxScale` support.
 */
@Component({
  selector: 'app-heatmap-chart',
  standalone: true,
  imports: [ChartCanvasComponent, ChartCanvasControlsDirective, NumberInputComponent],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }
  `,
  template: `
    <ng-template appChartCanvasControls>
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
export class HeatmapChartComponent {
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Participant × bucket matrix data for the heatmap. */
  readonly dataset = input.required<HeatmapDataset>();

  /** Optional suggested maximum value overriding `observedMax`. */
  readonly maxScale = model<number | null>(null);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the horizontal time/category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.time:Time`);

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  /** Participant × time matrix projection for CSV and JSON export. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { xCategories, yParticipants, cells } = this.dataset();
    const matrix: number[][] = Array.from({ length: yParticipants.length }, () =>
      new Array<number>(xCategories.length).fill(0),
    );

    for (const [xIdx, yIdx, count] of cells) {
      if (matrix[yIdx] && xIdx >= 0 && xIdx < xCategories.length) {
        matrix[yIdx][xIdx] = count;
      }
    }

    return {
      headers: [$localize`:@@common.participant:Participant`, ...xCategories],
      keys: ['participant', ...xCategories],
      rows: yParticipants.map((p, idx) => [p.label, ...matrix[idx]]),
    };
  });

  /** Reactive ECharts option for the participant × time heatmap. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { xCategories, yParticipants, cells, observedMax } = this.dataset();
    const options = this.displayOptions();
    const suggestedMax = this.maxScale();
    const effectiveMax =
      suggestedMax !== null && suggestedMax > 0 ? suggestedMax : Math.max(observedMax, 1);

    const pieces = buildHeatmapPieces(effectiveMax);
    const showVisualMap = options.showLegend && cells.length > 0;
    const hasTitle = Boolean(this.title());
    const yLabels = yParticipants.map((p) => p.label);

    const xAxis = resolveCategoryAxis({
      categories: xCategories,
      title: this.categoryAxisTitle(),
      showTitle: options.showAxisTitles,
      isHorizontalAxis: true,
    }) as echarts.XAXisComponentOption;

    return {
      animationDurationUpdate: 220,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: {
        position: 'top',
        formatter: (raw: unknown) => {
          const item = raw as { value?: [number, number, number]; color?: string };
          if (!item.value) return '';
          const [xIdx, yIdx, count] = item.value;

          return this.tooltipRenderer.render({
            title: xCategories[xIdx] ?? '',
            sections: [
              {
                rows: [
                  {
                    ...(item.color ? { marker: { color: item.color, shape: 'square' } } : {}),
                    label: yLabels[yIdx] ?? '',
                    value: count,
                  },
                ],
              },
            ],
          });
        },
      },
      grid: {
        containLabel: true,
        top: (hasTitle ? 32 : 8) + (showVisualMap ? 32 : 0),
        left: 8,
        right: 12,
        bottom: options.showAxisTitles ? 26 : 8,
      },
      xAxis: {
        ...xAxis,
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: yLabels,
        inverse: true,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        splitArea: { show: false },
        axisLabel: {
          interval: 0,
          margin: 10,
          overflow: 'truncate',
          ellipsis: '…',
          width: 150,
        },
      },
      visualMap: {
        show: showVisualMap,
        type: 'piecewise',
        orient: 'horizontal',
        left: 'center',
        top: hasTitle ? 28 : 2,
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 12,
        selectedMode: 'multiple',
        pieces,
        outOfRange: {
          colorAlpha: 0.2,
        },
      },
      series: [
        {
          name: $localize`:@@common.entries:Entries`,
          type: 'heatmap',
          data: cells,
          label: {
            show: true,
            color: '#111827',
            fontWeight: 600,
            fontSize: 11,
            formatter: (params: unknown) => {
              const val = (params as { value?: [number, number, number] }).value?.[2] ?? 0;
              return val > 0 ? String(val) : '';
            },
          },
          itemStyle: {
            borderColor: '#ffffff',
            borderWidth: 1.5,
          },
          emphasis: {
            itemStyle: {
              borderColor: '#1f2937',
              borderWidth: 1.5,
            },
          },
        },
      ],
    };
  });
}
