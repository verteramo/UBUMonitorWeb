/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EChartsOption, LegendComponentOption } from 'echarts';
import { NgxEchartsDirective } from 'ngx-echarts';
import { CHART_COLOR_PALETTES, LegendPosition } from './chart-display.types';

export interface BarChartSeries {
  name: string;
  data: number[];
  color?: string;
}

export interface BarChartData {
  categories: string[];
  series: BarChartSeries[];
}

@Component({
  selector: 'app-bar-chart',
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
export class BarChartComponent {
  readonly data = input.required<BarChartData>();

  readonly title = input<string>('');
  readonly xAxisName = input<string>('');
  readonly yAxisName = input<string>('');
  readonly stacked = input<boolean>(false);
  readonly palette = input<readonly string[]>(CHART_COLOR_PALETTES[0].colors);
  readonly showLegend = input<boolean>(true);
  readonly legendPosition = input<LegendPosition>('top');
  readonly showAxisTitles = input<boolean>(true);
  readonly showDataLabels = input<boolean>(false);
  readonly showGridLines = input<boolean>(true);
  readonly emptyMessage = input<string>('No hay datos para mostrar');

  readonly hasData = computed(() => {
    const { categories, series } = this.data();
    return categories.length > 0 && series.some((s) => s.data.length > 0);
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const { categories, series } = this.data();
    const isStacked = this.stacked();
    const showTitles = this.showAxisTitles();
    const xName = showTitles ? this.xAxisName() : '';
    const yName = showTitles ? this.yAxisName() : '';
    const displayLegend = this.showLegend() && series.length > 1;
    const legendPos = this.legendPosition();
    const displayLabels = this.showDataLabels();
    const displayGrid = this.showGridLines();
    const hasTitle = Boolean(this.title());

    const maxCategoryLen = categories.reduce((max, c) => Math.max(max, c.length), 0);
    const rotate = maxCategoryLen > 14 || categories.length > 8 ? 35 : 0;
    const estimatedLabelHeight = rotate > 0 ? Math.min(95, Math.ceil(maxCategoryLen * 4.5)) : 20;

    const maxYValue = series.reduce((max, s) => Math.max(max, ...s.data), 0);
    const digits = Math.max(1, String(Math.ceil(maxYValue)).length);
    const yLabelsWidth = digits * 8 + 14;

    const xNameGap = estimatedLabelHeight + 14;
    const yNameGap = yLabelsWidth + 12;

    const legendOption: LegendComponentOption | undefined = displayLegend
      ? {
          type: 'scroll',
          data: series.map((s) => s.name),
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
      color: [...this.palette()],
      title: hasTitle
        ? {
            text: this.title(),
            left: 'center',
            top: 0,
          }
        : undefined,
      tooltip: {
        trigger: 'axis',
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
        nameTextStyle: {
          fontWeight: 'bold',
        },
        data: categories,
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
        nameTextStyle: {
          fontWeight: 'bold',
        },
        minInterval: 1,
        splitLine: {
          show: displayGrid,
        },
      },
      series: series.map((s) => ({
        name: s.name,
        type: 'bar',
        stack: isStacked ? 'total' : undefined,
        barMaxWidth: 56,
        barGap: '10%',
        data: s.data,
        label: {
          show: displayLabels,
          position: isStacked ? 'inside' : 'top',
          formatter: (params: unknown) => {
            const val = (params as { value: number }).value;
            return val > 0 ? String(val) : '';
          },
        },
        itemStyle: {
          color: s.color,
          borderRadius: isStacked ? 0 : [3, 3, 0, 0],
        },
      })),
    };
  });
}
