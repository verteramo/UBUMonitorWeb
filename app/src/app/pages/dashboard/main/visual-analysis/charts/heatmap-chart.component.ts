/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { NgxEchartsDirective } from 'ngx-echarts';
import { LegendPosition } from './chart-display.types';

export interface HeatmapData {
  xCategories: string[];
  yCategories: string[];
  /** Tuplas [xIndex, yIndex, value] */
  values: [number, number, number][];
}

@Component({
  selector: 'app-heatmap-chart',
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
export class HeatmapChartComponent {
  readonly data = input.required<HeatmapData>();

  readonly title = input<string>('');
  readonly xAxisName = input<string>('');
  readonly yAxisName = input<string>('');
  readonly colorRange = input<[string, string, string, string]>([
    '#eef2ff',
    '#9fa8da',
    '#5c6bc0',
    '#4a2574',
  ]);
  readonly showLegend = input<boolean>(true);
  readonly legendPosition = input<LegendPosition>('top');
  readonly showAxisTitles = input<boolean>(true);
  readonly showDataLabels = input<boolean>(true);
  readonly showGridLines = input<boolean>(true);
  readonly emptyMessage = input<string>('No hay datos para mostrar');

  readonly hasData = computed(() => {
    const { xCategories, yCategories } = this.data();
    return xCategories.length > 0 && yCategories.length > 0;
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    const { xCategories, yCategories, values } = this.data();
    const showTitles = this.showAxisTitles();
    const xName = showTitles ? this.xAxisName() : '';
    const yName = showTitles ? this.yAxisName() : '';
    const displayLegend = this.showLegend();
    const legendPos = this.legendPosition();
    const displayLabels = this.showDataLabels();
    const displayGrid = this.showGridLines();

    const maxValue = values.reduce((max, item) => (item[2] > max ? item[2] : max), 0);
    const enableZoom = yCategories.length > 18;
    const isVerticalLegend = legendPos === 'left' || legendPos === 'right';

    const rotate = xCategories.length > 5 ? 38 : 0;
    const maxLabelLength = xCategories.reduce((max, label) => Math.max(max, label.length), 0);
    const xNameGap =
      rotate > 0
        ? Math.min(
            130,
            Math.max(48, Math.ceil(maxLabelLength * 5.6 * Math.sin((rotate * Math.PI) / 180)) + 20),
          )
        : 32;

    const topPadding = (this.title() ? 36 : 0) + (displayLegend && legendPos === 'top' ? 38 : 12);
    const bottomPadding = (xName ? 32 : 12) + (displayLegend && legendPos === 'bottom' ? 40 : 0);
    const leftPadding = (yName ? 48 : 16) + (displayLegend && legendPos === 'left' ? 76 : 0);
    const rightPadding = (enableZoom ? 28 : 12) + (displayLegend && legendPos === 'right' ? 76 : 0);

    return {
      title: this.title()
        ? {
            text: this.title(),
            left: 'center',
            top: 0,
          }
        : undefined,
      tooltip: {
        position: 'top',
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number] };
          const [xIdx, yIdx, val] = p.value;
          const xLabel = xCategories[xIdx] ?? '';
          const yLabel = yCategories[yIdx] ?? '';
          return `<strong>${yLabel}</strong><br/>${xLabel}: <b>${val}</b>`;
        },
      },
      grid: {
        left: leftPadding,
        right: rightPadding,
        top: topPadding,
        bottom: bottomPadding,
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        name: xName,
        nameLocation: 'middle',
        nameGap: xNameGap,
        nameTextStyle: { fontWeight: 'bold' },
        data: xCategories,
        splitArea: { show: displayGrid },
        axisLabel: {
          rotate,
          interval: 0,
        },
      },
      yAxis: {
        type: 'category',
        name: yName,
        nameTextStyle: { fontWeight: 'bold' },
        data: yCategories,
        splitArea: { show: displayGrid },
        axisLabel: {
          interval: 0,
          width: 150,
          overflow: 'truncate',
        },
      },
      visualMap: {
        show: displayLegend,
        min: 0,
        max: Math.max(1, maxValue),
        calculable: true,
        orient: isVerticalLegend ? 'vertical' : 'horizontal',
        top: legendPos === 'top' ? (this.title() ? 28 : 0) : isVerticalLegend ? 'middle' : 'auto',
        bottom: legendPos === 'bottom' ? 0 : 'auto',
        left: legendPos === 'left' ? 0 : isVerticalLegend ? 'auto' : 'center',
        right: legendPos === 'right' ? (enableZoom ? 26 : 0) : 'auto',
        itemWidth: 12,
        itemHeight: 140,
        inRange: {
          color: this.colorRange(),
        },
      },
      dataZoom: enableZoom
        ? [
            {
              type: 'slider',
              yAxisIndex: 0,
              right: 6,
              width: 14,
              startValue: Math.max(0, yCategories.length - 18),
              endValue: yCategories.length - 1,
            },
            {
              type: 'inside',
              yAxisIndex: 0,
            },
          ]
        : undefined,
      series: [
        {
          type: 'heatmap',
          data: values,
          label: {
            show: displayLabels && xCategories.length <= 16 && yCategories.length <= 28,
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 8,
              shadowColor: 'rgba(0, 0, 0, 0.3)',
            },
          },
        },
      ],
    };
  });
}
