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
import { DistributionSummaryRow, EChartsDistributionDataset } from '../../data/data.types';
import { ChartCanvasComponent, ChartControlsDirective } from './chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveCategoryAxis,
  resolveChartColors,
  resolveChartGrid,
  resolveChartTitle,
  resolveValueAxis,
} from './chart.config';

export type BoxplotOrientation = 'vertical' | 'horizontal';

type Segment = { x1: number; y1: number; x2: number; y2: number };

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
  readonly dataset = input.required<EChartsDistributionDataset>();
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
    const { categories, summaryDimensions, summarySource, samplesSource } = this.dataset();
    const options = this.displayOptions();
    const [color] = resolveChartColors(options, 1);
    const fillColor = applyHexAlpha(color, 0.28);
    const horizontal = this.isHorizontal();
    const showStdDev = this.isStdDevVisible();
    const notched = this.isNotched();
    const hasTitle = Boolean(this.title());

    const jitterPoints = samplesSource.map(([catIdx, , value, userId], idx) => {
      const jitter = (deterministicUnit(catIdx, userId, idx) - 0.5) * 0.42;
      const catCoord = catIdx + jitter;
      return horizontal ? [value, catCoord] : [catCoord, value];
    });

    const statsCols: [string, string, string, string, string] = [
      'min',
      'q1',
      'median',
      'q3',
      'max',
    ];

    const series: echarts.SeriesOption[] = [
      notched
        ? {
            type: 'custom',
            datasetIndex: 0,
            color,
            itemStyle: { color: fillColor, borderColor: color },
            renderItem: (_params, api) =>
              renderNotchedBox(api, horizontal, color, fillColor, options.showDataLabels),
            z: 2,
          }
        : {
            type: 'boxplot',
            datasetIndex: 0,
            colorBy: 'series',
            itemStyle: { color: fillColor, borderColor: color, borderWidth: 1.5 },
            encode: horizontal ? { x: statsCols, y: 'catIdx' } : { x: 'catIdx', y: statsCols },
            label: {
              show: options.showDataLabels,
              position: horizontal ? 'right' : 'top',
              formatter: (params) => {
                const row = params.value as DistributionSummaryRow;
                return Number.isFinite(row?.[5]) ? formatStatValue(row[5]) : '';
              },
              color,
              fontSize: 11,
              fontWeight: 600,
            },
            z: 2,
          },
      {
        type: 'scatter',
        datasetIndex: 1,
        silent: true,
        symbolSize: 4.5,
        itemStyle: { color: applyHexAlpha(color, 0.72) },
        encode: { x: 0, y: 1 },
        z: 3,
      },
    ];

    if (showStdDev) {
      series.push({
        type: 'custom',
        datasetIndex: 0,
        silent: true,
        renderItem: (_params, api) => renderStdDevOverlay(api, horizontal, color),
        z: 4,
      });
    }

    return {
      animationDurationUpdate: 260,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      dataset: [{ dimensions: summaryDimensions, source: summarySource }, { source: jitterPoints }],
      tooltip: {
        trigger: 'item',
        formatter: (rawParams) => formatBoxplotTooltip(rawParams, showStdDev),
      },
      legend: { show: false },
      grid: resolveChartGrid({
        legendPosition: options.legendPosition,
        showLegend: false,
        showAxisTitles: options.showAxisTitles,
        hasTitle,
      }),
      xAxis: horizontal
        ? resolveValueAxis({
            title: this.valueAxisTitle(),
            showTitle: options.showAxisTitles,
            showGridLines: options.showGridLines,
            isHorizontalAxis: true,
          })
        : resolveCategoryAxis({
            categories,
            title: this.categoryAxisTitle(),
            showTitle: options.showAxisTitles,
            isHorizontalAxis: true,
          }),
      yAxis: horizontal
        ? {
            ...resolveCategoryAxis({
              categories,
              title: this.categoryAxisTitle(),
              showTitle: options.showAxisTitles,
              isHorizontalAxis: false,
            }),
            inverse: true,
          }
        : resolveValueAxis({
            title: this.valueAxisTitle(),
            showTitle: options.showAxisTitles,
            showGridLines: options.showGridLines,
            isHorizontalAxis: false,
          }),
      series,
    };
  });

  protected toggleOrientation(): void {
    this.currentOrientation.update((current) =>
      current === 'vertical' ? 'horizontal' : 'vertical',
    );
  }
}

type RenderApi = Parameters<NonNullable<echarts.CustomSeriesOption['renderItem']>>[1];

function renderNotchedBox(
  api: RenderApi,
  horizontal: boolean,
  color: string,
  fillColor: string,
  showDataLabels: boolean,
): echarts.CustomSeriesRenderItemReturn {
  const catIdx = api.value(0) as number;
  const [low, q1, median, q3, high, notchLow, notchHigh] = [3, 4, 5, 6, 7, 8, 9].map(
    (i) => api.value(i) as number,
  );
  if (!Number.isFinite(q1) || !Number.isFinite(q3)) {
    return null;
  }

  const boxWidth = computeBoxWidth(api, horizontal);
  const halfW = boxWidth / 2;
  const capHalf = Math.max(3, halfW * 0.55);
  const notchInset = Math.min(halfW * 0.38, 7);
  const medianSpan = halfW - notchInset;

  const [pLow, pQ1, pMed, pQ3, pHigh, pNL, pNH] = [
    low,
    q1,
    median,
    q3,
    high,
    notchLow,
    notchHigh,
  ].map((v) => toScreenPoint(api, horizontal, catIdx, v));

  const rawPoly: [number, number][] = [
    [pQ1[0] - halfW, pQ1[1]],
    [pNL[0] - halfW, pNL[1]],
    [pMed[0] - medianSpan, pMed[1]],
    [pNH[0] - halfW, pNH[1]],
    [pQ3[0] - halfW, pQ3[1]],
    [pQ3[0] + halfW, pQ3[1]],
    [pNH[0] + halfW, pNH[1]],
    [pMed[0] + medianSpan, pMed[1]],
    [pNL[0] + halfW, pNL[1]],
    [pQ1[0] + halfW, pQ1[1]],
  ];

  const rawSegments: { seg: Segment; width: number }[] = [
    { seg: { x1: pLow[0], y1: pLow[1], x2: pQ1[0], y2: pQ1[1] }, width: 1.5 },
    {
      seg: { x1: pLow[0] - capHalf, y1: pLow[1], x2: pLow[0] + capHalf, y2: pLow[1] },
      width: 1.5,
    },
    { seg: { x1: pQ3[0], y1: pQ3[1], x2: pHigh[0], y2: pHigh[1] }, width: 1.5 },
    {
      seg: { x1: pHigh[0] - capHalf, y1: pHigh[1], x2: pHigh[0] + capHalf, y2: pHigh[1] },
      width: 1.5,
    },
    {
      seg: { x1: pMed[0] - medianSpan, y1: pMed[1], x2: pMed[0] + medianSpan, y2: pMed[1] },
      width: 2,
    },
  ];

  const children: NonNullable<echarts.CustomSeriesRenderItemReturn>[] = [
    {
      type: 'polygon',
      shape: { points: rawPoly.map(([x, y]) => (horizontal ? rotateAround(x, y, pMed) : [x, y])) },
      style: { fill: fillColor, stroke: color, lineWidth: 1.5 },
    },
    ...rawSegments.map(({ seg, width }) => ({
      type: 'line' as const,
      shape: horizontal ? rotateSegmentAround(seg, pMed) : seg,
      style: { stroke: color, lineWidth: width },
    })),
  ];

  if (showDataLabels) {
    children.push({
      type: 'text',
      x: horizontal ? pHigh[0] + 6 : pHigh[0],
      y: horizontal ? pHigh[1] : pHigh[1] - 6,
      style: {
        text: formatStatValue(median),
        align: horizontal ? 'left' : 'center',
        verticalAlign: horizontal ? 'middle' : 'bottom',
        fill: color,
        fontSize: 11,
        fontWeight: 600,
      },
    });
  }

  return { type: 'group', children };
}

function renderStdDevOverlay(
  api: RenderApi,
  horizontal: boolean,
  color: string,
): echarts.CustomSeriesRenderItemReturn {
  const catIdx = api.value(0) as number;
  const mean = api.value(10) as number;
  const sdLow = api.value(11) as number;
  const sdHigh = api.value(12) as number;
  if (!Number.isFinite(mean)) {
    return null;
  }

  const boxWidth = computeBoxWidth(api, horizontal);
  const halfW = boxWidth * 0.42;
  const capHalf = Math.max(3, boxWidth * 0.25);
  const pMean = toScreenPoint(api, horizontal, catIdx, mean);
  const pLow = toScreenPoint(api, horizontal, catIdx, sdLow);
  const pHigh = toScreenPoint(api, horizontal, catIdx, sdHigh);

  const rawShapes: Segment[] = [
    { x1: pMean[0] - halfW, y1: pMean[1], x2: pMean[0] + halfW, y2: pMean[1] },
    { x1: pLow[0], y1: pLow[1], x2: pHigh[0], y2: pHigh[1] },
    { x1: pLow[0] - capHalf, y1: pLow[1], x2: pLow[0] + capHalf, y2: pLow[1] },
    { x1: pHigh[0] - capHalf, y1: pHigh[1], x2: pHigh[0] + capHalf, y2: pHigh[1] },
  ];

  return {
    type: 'group',
    children: rawShapes.map((shape, idx) => ({
      type: 'line',
      shape: horizontal ? rotateSegmentAround(shape, pMean) : shape,
      style: { stroke: color, lineWidth: 1.5, lineDash: idx === 0 ? [3, 2] : undefined },
    })),
  };
}

function toScreenPoint(
  api: RenderApi,
  horizontal: boolean,
  catCoord: number,
  valCoord: number,
): [number, number] {
  const [px, py] = api.coord(horizontal ? [valCoord, catCoord] : [catCoord, valCoord]);
  return [px, py];
}

function rotateAround(x: number, y: number, [cx, cy]: [number, number]): [number, number] {
  return [cx - (y - cy), cy + (x - cx)];
}

function rotateSegmentAround(seg: Segment, pivot: [number, number]): Segment {
  const [x1, y1] = rotateAround(seg.x1, seg.y1, pivot);
  const [x2, y2] = rotateAround(seg.x2, seg.y2, pivot);
  return { x1, y1, x2, y2 };
}

function deterministicUnit(a: number, b: number, c: number): number {
  const x = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

function computeBoxWidth(api: RenderApi, horizontal: boolean): number {
  const size = api.size!(horizontal ? [0, 1] : [1, 0]);
  const categoryBandPx = Array.isArray(size) ? size[horizontal ? 1 : 0] : size;
  return Math.max(8, Math.min(48, categoryBandPx * 0.52));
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

function formatBoxplotTooltip(rawParams: unknown, showStdDev: boolean): string {
  const params = rawParams as { value?: DistributionSummaryRow };
  const row = params.value;
  if (!row || row.length < 13) {
    return '';
  }

  const [, category, count, min, q1, median, q3, max, , , mean, sdLow] = row;
  const stdDev = mean - sdLow;

  const lines = [
    `<strong>${category}</strong> (n = ${count})`,
    `Max: <b>${formatStatValue(max)}</b>`,
    `Q3: <b>${formatStatValue(q3)}</b>`,
    `Median: <b>${formatStatValue(median)}</b>`,
    `Q1: <b>${formatStatValue(q1)}</b>`,
    `Min: <b>${formatStatValue(min)}</b>`,
  ];

  if (showStdDev) {
    lines.push(`Mean ± SD: <b>${formatStatValue(mean)} ± ${formatStatValue(stdDev)}</b>`);
  }

  return lines.join('<br/>');
}
