/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import * as echarts from 'echarts';
import { EChartsTableDataset } from '../../data/data.types';
import { ChartCanvasComponent } from './chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  resolveCategoryAxis,
  resolveChartColors,
  resolveChartGrid,
  resolveChartTitle,
  resolveChartVisualMap,
} from './chart.config';

@Component({
  selector: 'app-heatmap-chart',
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
  template: `<app-chart-canvas [option]="chartOption()" [(displayOptions)]="displayOptions" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeatmapChartComponent {
  readonly dataset = input.required<EChartsTableDataset>();
  readonly title = input<string>('');
  readonly xAxisTitle = input<string>($localize`Category`);
  readonly yAxisTitle = input<string>($localize`Participant`);
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { seriesNames, source } = this.dataset();
    const options = this.displayOptions();
    const [primaryColor] = resolveChartColors(options, 1);
    const xCategories = source.map((row) => String(row[0] ?? ''));
    const showLegend = options.showLegend;
    const hasTitle = Boolean(this.title());

    let maxValue = 1;
    const cells: [number, number, number][] = [];

    source.forEach((row, xIdx) => {
      seriesNames.forEach((_, yIdx) => {
        const val = Number(row[yIdx + 1] ?? 0);
        if (val > maxValue) {
          maxValue = val;
        }
        cells.push([xIdx, yIdx, val]);
      });
    });

    return {
      title: resolveChartTitle(this.title()),
      dataset: {
        dimensions: ['x', 'y', 'value'],
        source: cells,
      },
      tooltip: {
        position: 'top',
        formatter: (params: unknown) => {
          const { value } = params as { value: [number, number, number] };
          const xName = xCategories[value[0]] ?? '';
          const yName = seriesNames[value[1]] ?? '';
          return `<strong>${yName}</strong><br/>${xName}: <strong>${value[2]}</strong>`;
        },
      },
      grid: resolveChartGrid({
        legendPosition: options.legendPosition,
        showLegend,
        showAxisTitles: options.showAxisTitles,
        hasTitle,
        extraLegendSpace: 14,
      }),
      xAxis: resolveCategoryAxis({
        categories: xCategories,
        title: this.xAxisTitle(),
        showTitle: options.showAxisTitles,
        isHorizontalAxis: true,
      }),
      yAxis: {
        ...resolveCategoryAxis({
          categories: seriesNames,
          title: this.yAxisTitle(),
          showTitle: options.showAxisTitles,
          isHorizontalAxis: false,
          maxLabelWidth: 100,
        }),
        inverse: true,
      },
      visualMap: {
        show: showLegend,
        min: 0,
        max: maxValue,
        dimension: 2,
        calculable: true,
        ...resolveChartVisualMap(options.legendPosition, hasTitle),
        inRange: {
          color: ['rgba(128, 128, 128, 0.08)', primaryColor],
        },
      },
      series: [
        {
          type: 'heatmap',
          encode: { x: 0, y: 1, value: 2 },
          label: { show: options.showDataLabels },
          emphasis: {
            itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0, 0, 0, 0.25)' },
          },
        },
      ],
    };
  });
}
