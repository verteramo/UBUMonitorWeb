/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EChartsOption, LegendComponentOption } from 'echarts';
import * as echarts from 'echarts';
import { NgxEchartsDirective } from 'ngx-echarts';
import { CHART_COLOR_PALETTES, LegendPosition } from './chart-display.types';

export interface BoxplotChartData {
  categories: string[];
  /** Matriz donde cada fila contiene las observaciones numéricas de una categoría */
  distributions: number[][];
}

interface BoxplotStats {
  boxData: [number, number, number, number, number][];
  outliers: [number, number][];
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  return next !== undefined ? sorted[base] + rest * (next - sorted[base]) : sorted[base];
}

function computeBoxplotStats(distributions: number[][]): BoxplotStats {
  const boxData: [number, number, number, number, number][] = [];
  const outliers: [number, number][] = [];

  distributions.forEach((rawValues, categoryIndex) => {
    if (rawValues.length === 0) {
      boxData.push([0, 0, 0, 0, 0]);
      return;
    }

    const sorted = [...rawValues].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const median = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;

    const lowFence = q1 - 1.5 * iqr;
    const highFence = q3 + 1.5 * iqr;

    const inliers = sorted.filter((v) => v >= lowFence && v <= highFence);
    const whiskerMin = inliers.length > 0 ? inliers[0] : sorted[0];
    const whiskerMax = inliers.length > 0 ? inliers[inliers.length - 1] : sorted[sorted.length - 1];

    boxData.push([whiskerMin, q1, median, q3, whiskerMax]);

    for (const value of sorted) {
      if (value < lowFence || value > highFence) {
        outliers.push([categoryIndex, value]);
      }
    }
  });

  return { boxData, outliers };
}

@Component({
  selector: 'app-boxplot-chart',
  standalone: true,
  imports: [NgxEchartsDirective],
  template: `
    @if (hasData()) {
      <div echarts [options]="chartOptions()" class="chart-container"></div>
    } @else {
      <div class="empty-state">{{ emptyMessage() }}</div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .chart-container {
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }

    .empty-state {
      flex: 1;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 0;
      color: var(--mat-sys-on-surface-variant);
      font-style: italic;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoxplotChartComponent {
  readonly data = input.required<BoxplotChartData>();

  readonly title = input<string>('');
  readonly xAxisName = input<string>('');
  readonly yAxisName = input<string>('');
  readonly primaryColor = input<string>(CHART_COLOR_PALETTES[0].colors[0]);
  readonly secondaryColor = input<string>(CHART_COLOR_PALETTES[0].colors[1]);
  readonly showLegend = input<boolean>(true);
  readonly legendPosition = input<LegendPosition>('top');
  readonly showAxisTitles = input<boolean>(true);
  readonly showDataLabels = input<boolean>(false);
  readonly showGridLines = input<boolean>(true);
  readonly emptyMessage = input<string>('No hay datos para mostrar');

  readonly hasData = computed(() => {
    const { categories, distributions } = this.data();
    return categories.length > 0 && distributions.some((d) => d.length > 0);
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const { categories, distributions } = this.data();
    const { boxData, outliers } = computeBoxplotStats(distributions);
    const showTitles = this.showAxisTitles();
    const xName = showTitles ? this.xAxisName() : '';
    const yName = showTitles ? this.yAxisName() : '';
    const displayLegend = this.showLegend();
    const legendPos = this.legendPosition();
    const displayLabels = this.showDataLabels();
    const displayGrid = this.showGridLines();
    const primary = this.primaryColor();
    const secondary = this.secondaryColor();
    const hasTitle = Boolean(this.title());

    const maxCategoryLen = categories.reduce((max, c) => Math.max(max, c.length), 0);
    const rotate = maxCategoryLen > 14 || categories.length > 8 ? 35 : 0;
    const estimatedLabelHeight = rotate > 0 ? Math.min(95, Math.ceil(maxCategoryLen * 4.5)) : 20;

    const maxYValue = distributions.reduce((max, dist) => Math.max(max, ...dist), 0);
    const digits = Math.max(1, String(Math.ceil(maxYValue)).length);
    const yLabelsWidth = digits * 8 + 14;

    const xNameGap = estimatedLabelHeight + 14;
    const yNameGap = yLabelsWidth + 12;

    const legendOption: LegendComponentOption | undefined = displayLegend
      ? {
          type: 'scroll',
          icon: 'roundRect',
          data: ['Distribución', 'Atípicos'],
          ...(legendPos === 'bottom'
            ? { orient: 'horizontal', left: 'center', bottom: 4 }
            : legendPos === 'left'
              ? { orient: 'vertical', left: 4, top: 'middle' }
              : legendPos === 'right'
                ? { orient: 'vertical', right: 4, top: 'middle' }
                : { orient: 'horizontal', left: 'center', top: hasTitle ? 28 : 4 }),
        }
      : undefined;

    return {
      title: hasTitle
        ? {
            text: this.title(),
            left: 'center',
            top: 0,
          }
        : undefined,
      tooltip: {
        trigger: 'item',
        axisPointer: { type: 'shadow' },
      },
      legend: legendOption,
      grid: {
        top: (hasTitle ? 32 : 16) + (displayLegend && legendPos === 'top' ? 32 : 0),
        right: 20 + (displayLegend && legendPos === 'right' ? 130 : 0),
        bottom:
          estimatedLabelHeight +
          (xName ? 26 : 12) +
          (displayLegend && legendPos === 'bottom' ? 36 : 0),
        left: yLabelsWidth + (yName ? 26 : 10) + (displayLegend && legendPos === 'left' ? 130 : 0),
        containLabel: false,
      },
      xAxis: {
        type: 'category',
        name: xName,
        nameLocation: 'middle',
        nameGap: xNameGap,
        nameTextStyle: { fontWeight: 'bold' },
        data: categories,
        boundaryGap: true,
        splitArea: { show: false },
        axisLabel: {
          rotate,
          interval: 0,
        },
      },
      yAxis: {
        type: 'value',
        name: yName,
        nameLocation: 'middle',
        nameGap: yNameGap,
        nameTextStyle: { fontWeight: 'bold' },
        minInterval: 1,
        splitLine: { show: displayGrid },
        splitArea: { show: displayGrid },
      },
      series: [
        {
          name: 'Distribución',
          type: 'boxplot',
          data: boxData,
          itemStyle: {
            color: echarts.color.modifyAlpha(secondary, 0.35),
            borderColor: primary,
            borderWidth: 1.5,
          },
          tooltip: {
            formatter: (params: unknown) => {
              const p = params as { name: string; value: number[] };
              const [, min, q1, median, q3, max] = p.value;
              return [
                `<strong>${p.name}</strong>`,
                `Máximo: <b>${max}</b>`,
                `Q3 (75%): <b>${q3}</b>`,
                `Mediana: <b>${median}</b>`,
                `Q1 (25%): <b>${q1}</b>`,
                `Mínimo: <b>${min}</b>`,
              ].join('<br/>');
            },
          },
        },
        {
          name: 'Atípicos',
          type: 'scatter',
          data: outliers,
          label: {
            show: displayLabels,
            position: 'top',
            formatter: (params: unknown) => {
              const p = params as { value: [number, number] };
              return String(p.value[1]);
            },
          },
          itemStyle: {
            color: primary,
          },
          tooltip: {
            formatter: (params: unknown) => {
              const p = params as { value: [number, number] };
              const cat = categories[p.value[0]] ?? '';
              return `<strong>${cat}</strong><br/>Valor atípico: <b>${p.value[1]}</b>`;
            },
          },
        },
      ],
    };
  });
}
