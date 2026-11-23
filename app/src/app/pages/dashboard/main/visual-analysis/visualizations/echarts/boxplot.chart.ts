/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  model,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import * as echarts from 'echarts';
import { DistributionSeriesDataset, DistributionSummary } from '../../data/data.types';
import { ChartCanvasComponent, ChartControlsDirective } from './chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveCategoryAxis,
  resolveChartColors,
  resolveChartGrid,
  resolveChartLegend,
  resolveChartTitle,
  resolveValueAxis,
} from './chart.config';

export type BoxplotOrientation = 'vertical' | 'horizontal';

/**
 * Multi-series boxplot chart component backed by Apache ECharts.
 *
 * Consumes a {@link DistributionSeriesDataset} and supports horizontal orientation,
 * mean + standard deviation ($\mu \pm \sigma$) overlays, outliers scatter, and
 * McGill–Tukey notched median confidence intervals matching UBUMonitor Desktop.
 */
@Component({
  selector: 'app-boxplot-chart',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule, ChartCanvasComponent, ChartControlsDirective],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    .horizontal-boxplot-icon {
      transform: rotate(90deg);
    }
  `,
  template: `
    <app-chart-canvas [option]="chartOption()" [(displayOptions)]="displayOptions">
      <ng-template chartControls>
        <button
          type="button"
          [class.active]="isHorizontal()"
          [attr.aria-pressed]="isHorizontal()"
          i18n-aria-label
          aria-label="Horizontal mode"
          i18n-matTooltip
          matTooltip="Horizontal mode"
          (click)="toggleOrientation()"
        >
          <mat-icon class="horizontal-boxplot-icon" aria-hidden="true">candlestick_chart</mat-icon>
        </button>

        <button
          type="button"
          [class.active]="isStdDevVisible()"
          [attr.aria-pressed]="isStdDevVisible()"
          i18n-aria-label
          aria-label="Standard deviation"
          i18n-matTooltip
          matTooltip="Standard deviation"
          (click)="isStdDevVisible.set(!isStdDevVisible())"
        >
          <mat-icon aria-hidden="true">straighten</mat-icon>
        </button>

        <button
          type="button"
          [class.active]="isNotched()"
          [attr.aria-pressed]="isNotched()"
          i18n-aria-label
          aria-label="Notch"
          i18n-matTooltip
          matTooltip="Notch"
          (click)="isNotched.set(!isNotched())"
        >
          <mat-icon aria-hidden="true">unfold_less</mat-icon>
        </button>
      </ng-template>
    </app-chart-canvas>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoxplotChartComponent {
  readonly dataset = input.required<DistributionSeriesDataset>();
  readonly title = input<string>('');
  readonly categoryAxisTitle = input<string>($localize`Category`);
  readonly valueAxisTitle = input<string>($localize`Records`);
  readonly orientation = input<BoxplotOrientation>('vertical');
  readonly showStdDev = input<boolean>(false);
  readonly notched = input<boolean>(false);
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  protected readonly currentOrientation = linkedSignal<BoxplotOrientation>(() =>
    this.orientation(),
  );
  protected readonly isHorizontal = computed(() => this.currentOrientation() === 'horizontal');
  protected readonly isStdDevVisible = linkedSignal(() => this.showStdDev());
  protected readonly isNotched = linkedSignal(() => this.notched());

  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { categories, series } = this.dataset();
    const options = this.displayOptions();
    const colors = resolveChartColors(options, series.length);
    const isHorizontal = this.isHorizontal();
    const showStdDev = this.isStdDevVisible();
    const notched = this.isNotched();
    const showLegend = options.showLegend && series.length > 1;
    const hasTitle = Boolean(this.title());
    const seriesCount = Math.max(1, series.length);

    const categoryAxis = resolveCategoryAxis({
      categories,
      title: this.categoryAxisTitle(),
      showTitle: options.showAxisTitles,
      isHorizontalAxis: !isHorizontal,
    });

    const valueAxis = resolveValueAxis({
      title: this.valueAxisTitle(),
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: isHorizontal,
    });

    const echartsSeries: echarts.SeriesOption[] = [];

    series.forEach((item, seriesIndex) => {
      const color = colors[seriesIndex % colors.length];
      const fillColor = applyHexAlpha(color, 0.28);

      // 1. Custom boxplot renderer supporting standard and notched median confidence intervals
      echartsSeries.push({
        name: item.name,
        type: 'custom',
        color,
        itemStyle: { color: fillColor, borderColor: color },
        data: item.distributions.map((summary, categoryIndex) => ({
          value: summary
            ? [
                categoryIndex,
                summary.stats[0],
                summary.stats[1],
                summary.stats[2],
                summary.stats[3],
                summary.stats[4],
                summary.notchLower,
                summary.notchUpper,
              ]
            : [categoryIndex, NaN, NaN, NaN, NaN, NaN, NaN, NaN],
          summary,
        })),
        renderItem: (_params, api) => {
          const categoryIndex = api.value(0) as number;
          const low = api.value(1) as number;
          const q1 = api.value(2) as number;
          const median = api.value(3) as number;
          const q3 = api.value(4) as number;
          const high = api.value(5) as number;
          const notchLow = api.value(6) as number;
          const notchHigh = api.value(7) as number;

          if (!Number.isFinite(q1) || !Number.isFinite(q3)) {
            return null;
          }

          const { centerOffset, boxWidth } = computeBoxSlotGeometry(
            api,
            seriesIndex,
            seriesCount,
            isHorizontal,
          );
          const halfWidth = boxWidth / 2;
          const whiskerCapHalf = Math.max(3, halfWidth * 0.55);
          const notchInset = notched ? Math.min(halfWidth * 0.38, 7) : 0;

          const toPoint = (catCoord: number, valCoord: number): number[] =>
            api.coord(isHorizontal ? [valCoord, catCoord] : [catCoord, valCoord]);

          const centerCat = categoryIndex + centerOffset;
          const pLow = toPoint(centerCat, low);
          const pQ1 = toPoint(centerCat, q1);
          const pMedian = toPoint(centerCat, median);
          const pQ3 = toPoint(centerCat, q3);
          const pHigh = toPoint(centerCat, high);
          const pNotchLow = toPoint(centerCat, notchLow);
          const pNotchHigh = toPoint(centerCat, notchHigh);

          const polygonPoints = isHorizontal
            ? [
                [pQ1[0], pQ1[1] - halfWidth],
                [pNotchLow[0], pNotchLow[1] - halfWidth],
                [pMedian[0], pMedian[1] - (halfWidth - notchInset)],
                [pNotchHigh[0], pNotchHigh[1] - halfWidth],
                [pQ3[0], pQ3[1] - halfWidth],
                [pQ3[0], pQ3[1] + halfWidth],
                [pNotchHigh[0], pNotchHigh[1] + halfWidth],
                [pMedian[0], pMedian[1] + (halfWidth - notchInset)],
                [pNotchLow[0], pNotchLow[1] + halfWidth],
                [pQ1[0], pQ1[1] + halfWidth],
              ]
            : [
                [pQ1[0] - halfWidth, pQ1[1]],
                [pNotchLow[0] - halfWidth, pNotchLow[1]],
                [pMedian[0] - (halfWidth - notchInset), pMedian[1]],
                [pNotchHigh[0] - halfWidth, pNotchHigh[1]],
                [pQ3[0] - halfWidth, pQ3[1]],
                [pQ3[0] + halfWidth, pQ3[1]],
                [pNotchHigh[0] + halfWidth, pNotchHigh[1]],
                [pMedian[0] + (halfWidth - notchInset), pMedian[1]],
                [pNotchLow[0] + halfWidth, pNotchLow[1]],
                [pQ1[0] + halfWidth, pQ1[1]],
              ];

          const whiskerLines = isHorizontal
            ? [
                { x1: pLow[0], y1: pLow[1], x2: pQ1[0], y2: pQ1[1] },
                {
                  x1: pLow[0],
                  y1: pLow[1] - whiskerCapHalf,
                  x2: pLow[0],
                  y2: pLow[1] + whiskerCapHalf,
                },
                { x1: pQ3[0], y1: pQ3[1], x2: pHigh[0], y2: pHigh[1] },
                {
                  x1: pHigh[0],
                  y1: pHigh[1] - whiskerCapHalf,
                  x2: pHigh[0],
                  y2: pHigh[1] + whiskerCapHalf,
                },
                {
                  x1: pMedian[0],
                  y1: pMedian[1] - (halfWidth - notchInset),
                  x2: pMedian[0],
                  y2: pMedian[1] + (halfWidth - notchInset),
                },
              ]
            : [
                { x1: pLow[0], y1: pLow[1], x2: pQ1[0], y2: pQ1[1] },
                {
                  x1: pLow[0] - whiskerCapHalf,
                  y1: pLow[1],
                  x2: pLow[0] + whiskerCapHalf,
                  y2: pLow[1],
                },
                { x1: pQ3[0], y1: pQ3[1], x2: pHigh[0], y2: pHigh[1] },
                {
                  x1: pHigh[0] - whiskerCapHalf,
                  y1: pHigh[1],
                  x2: pHigh[0] + whiskerCapHalf,
                  y2: pHigh[1],
                },
                {
                  x1: pMedian[0] - (halfWidth - notchInset),
                  y1: pMedian[1],
                  x2: pMedian[0] + (halfWidth - notchInset),
                  y2: pMedian[1],
                },
              ];

          const children: NonNullable<echarts.CustomSeriesRenderItemReturn>[] = [
            {
              type: 'polygon',
              shape: { points: polygonPoints },
              style: {
                fill: fillColor,
                stroke: color,
                lineWidth: 1.5,
              },
            },
            ...whiskerLines.map((line, lineIdx) => ({
              type: 'line' as const,
              shape: line,
              style: {
                stroke: color,
                lineWidth: lineIdx === 4 ? 2 : 1.5,
              },
            })),
          ];

          if (options.showDataLabels) {
            children.push({
              type: 'text',
              x: isHorizontal ? pHigh[0] + 6 : pHigh[0],
              y: isHorizontal ? pHigh[1] : pHigh[1] - 6,
              style: {
                text: formatStatValue(median),
                align: isHorizontal ? 'left' : 'center',
                verticalAlign: isHorizontal ? 'middle' : 'bottom',
                fill: color,
                fontSize: 11,
                fontWeight: 600,
              },
            });
          }

          return {
            type: 'group',
            children,
          };
        },
        z: 2,
      });

      // 2. Outliers scatter overlay
      const outlierCoords: (number | string)[][] = [];
      item.distributions.forEach((summary, categoryIndex) => {
        if (!summary) {
          return;
        }
        const offsetRatio = computeNormalizedSeriesOffset(seriesIndex, seriesCount);
        for (const outlier of summary.outliers) {
          outlierCoords.push(
            isHorizontal
              ? [outlier, categoryIndex + offsetRatio]
              : [categoryIndex + offsetRatio, outlier],
          );
        }
      });

      echartsSeries.push({
        name: item.name,
        type: 'scatter',
        silent: true,
        symbolSize: 5,
        itemStyle: { color },
        data: outlierCoords,
        z: 3,
      });

      // 3. Optional Mean & Standard Deviation (mean ± SD) overlay
      if (showStdDev) {
        echartsSeries.push({
          name: item.name,
          type: 'custom',
          silent: true,
          data: item.distributions.map((summary, categoryIndex) =>
            summary
              ? [
                  categoryIndex,
                  summary.mean,
                  summary.mean - summary.stdDev,
                  summary.mean + summary.stdDev,
                ]
              : [categoryIndex, NaN, NaN, NaN],
          ),
          renderItem: (_params, api) => {
            const categoryIndex = api.value(0) as number;
            const mean = api.value(1) as number;
            const sdLow = api.value(2) as number;
            const sdHigh = api.value(3) as number;

            if (!Number.isFinite(mean)) {
              return null;
            }

            const { centerOffset, boxWidth } = computeBoxSlotGeometry(
              api,
              seriesIndex,
              seriesCount,
              isHorizontal,
            );
            const halfWidth = boxWidth * 0.42;
            const capHalf = Math.max(3, boxWidth * 0.25);
            const centerCat = categoryIndex + centerOffset;

            const toPoint = (val: number): number[] =>
              api.coord(isHorizontal ? [val, centerCat] : [centerCat, val]);

            const pMean = toPoint(mean);
            const pLow = toPoint(sdLow);
            const pHigh = toPoint(sdHigh);

            const shapes = isHorizontal
              ? [
                  {
                    x1: pMean[0],
                    y1: pMean[1] - halfWidth,
                    x2: pMean[0],
                    y2: pMean[1] + halfWidth,
                  },
                  { x1: pLow[0], y1: pLow[1], x2: pHigh[0], y2: pHigh[1] },
                  { x1: pLow[0], y1: pLow[1] - capHalf, x2: pLow[0], y2: pLow[1] + capHalf },
                  { x1: pHigh[0], y1: pHigh[1] - capHalf, x2: pHigh[0], y2: pHigh[1] + capHalf },
                ]
              : [
                  {
                    x1: pMean[0] - halfWidth,
                    y1: pMean[1],
                    x2: pMean[0] + halfWidth,
                    y2: pMean[1],
                  },
                  { x1: pLow[0], y1: pLow[1], x2: pHigh[0], y2: pHigh[1] },
                  { x1: pLow[0] - capHalf, y1: pLow[1], x2: pLow[0] + capHalf, y2: pLow[1] },
                  { x1: pHigh[0] - capHalf, y1: pHigh[1], x2: pHigh[0] + capHalf, y2: pHigh[1] },
                ];

            return {
              type: 'group',
              children: shapes.map((shape, idx) => ({
                type: 'line',
                shape,
                style: {
                  stroke: color,
                  lineWidth: 1.5,
                  lineDash: idx === 0 ? [3, 2] : undefined,
                },
              })),
            };
          },
          z: 4,
        });
      }
    });

    return {
      animationDurationUpdate: 260,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: {
        trigger: 'item',
        formatter: (rawParams) => formatBoxplotTooltip(rawParams, categories, showStdDev),
      },
      legend: {
        show: showLegend,
        type: 'scroll',
        data: series.map((s) => s.name),
        ...resolveChartLegend(options.legendPosition, hasTitle),
      },
      grid: resolveChartGrid({
        legendPosition: options.legendPosition,
        showLegend,
        showAxisTitles: options.showAxisTitles,
        hasTitle,
      }),
      xAxis: isHorizontal ? valueAxis : categoryAxis,
      yAxis: isHorizontal ? { ...categoryAxis, inverse: true } : valueAxis,
      series: echartsSeries,
    };
  });

  /**
   * Toggles boxplot orientation between vertical and horizontal.
   */
  protected toggleOrientation(): void {
    this.currentOrientation.update((current) =>
      current === 'vertical' ? 'horizontal' : 'vertical',
    );
  }
}

function computeNormalizedSeriesOffset(seriesIndex: number, seriesCount: number): number {
  if (seriesCount <= 1) {
    return 0;
  }
  const groupSpan = 0.68;
  const step = groupSpan / seriesCount;
  return -groupSpan / 2 + step * (seriesIndex + 0.5);
}

function computeBoxSlotGeometry(
  api: Parameters<NonNullable<echarts.CustomSeriesOption['renderItem']>>[1],
  seriesIndex: number,
  seriesCount: number,
  isHorizontal: boolean,
): { centerOffset: number; boxWidth: number } {
  const size = api.size!(isHorizontal ? [0, 1] : [1, 0]);
  const categoryBandPx = Array.isArray(size) ? size[isHorizontal ? 1 : 0] : size;
  const groupSpan = 0.68;
  const slotSpan = groupSpan / seriesCount;
  const rawWidth = categoryBandPx * slotSpan * 0.78;
  const boxWidth = Math.max(8, Math.min(44, rawWidth));
  const centerOffset = computeNormalizedSeriesOffset(seriesIndex, seriesCount);

  return { centerOffset, boxWidth };
}

function applyHexAlpha(color: string, alpha: number): string {
  if (!color.startsWith('#')) {
    return color;
  }
  const hex = color.slice(1);
  const fullHex =
    hex.length === 3
      ? hex
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : hex.slice(0, 6);
  const r = Number.parseInt(fullHex.slice(0, 2), 16);
  const g = Number.parseInt(fullHex.slice(2, 4), 16);
  const b = Number.parseInt(fullHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatStatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function formatBoxplotTooltip(
  rawParams: unknown,
  categories: readonly string[],
  showStdDev: boolean,
): string {
  const params = rawParams as {
    seriesName?: string;
    data?: { value?: number[]; summary?: DistributionSummary | null };
  };
  const summary = params.data?.summary;
  const categoryIdx = params.data?.value?.[0];
  if (!summary || typeof categoryIdx !== 'number') {
    return '';
  }

  const categoryName = categories[categoryIdx] ?? '';
  const [min, q1, median, q3, max] = summary.stats;

  const lines = [
    `<strong>${categoryName}</strong>`,
    params.seriesName ? `<span>${params.seriesName} (n = ${summary.count})</span>` : '',
    `Max: <b>${formatStatValue(max)}</b>`,
    `Q3: <b>${formatStatValue(q3)}</b>`,
    `Median: <b>${formatStatValue(median)}</b>`,
    `Q1: <b>${formatStatValue(q1)}</b>`,
    `Min: <b>${formatStatValue(min)}</b>`,
  ];

  if (showStdDev) {
    lines.push(
      `Mean ± SD: <b>${formatStatValue(summary.mean)} ± ${formatStatValue(summary.stdDev)}</b>`,
    );
  }

  return lines.filter(Boolean).join('<br/>');
}
