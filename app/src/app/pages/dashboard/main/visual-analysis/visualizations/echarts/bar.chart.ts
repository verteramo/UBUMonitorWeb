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
import { CategoricalSeriesDataset, ScalarSeries } from '../../data/data.types';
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

export type BarChartOrientation = 'vertical' | 'horizontal';

/**
 * Multi-series bar chart component backed by Apache ECharts.
 *
 * Supports grouped/stacked toggle (switching seamlessly between `dataset` and
 * `stackedDataset`), horizontal/vertical rotation, and axis transposition.
 */
@Component({
  selector: 'app-bar-chart',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule, ChartCanvasComponent, ChartControlsDirective],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    .horizontal-bar-icon {
      transform: rotate(90deg);
    }
  `,
  template: `
    <app-chart-canvas [option]="chartOption()" [(displayOptions)]="displayOptions">
      <ng-template chartControls>
        <button
          type="button"
          [class.active]="isStacked()"
          [attr.aria-pressed]="isStacked()"
          i18n-aria-label
          aria-label="Toggle stacked bars"
          i18n-matTooltip
          matTooltip="Stacked bars"
          (click)="isStacked.set(!isStacked())"
        >
          <mat-icon aria-hidden="true">stacked_bar_chart</mat-icon>
        </button>

        <button
          type="button"
          [class.active]="isHorizontal()"
          [attr.aria-pressed]="isHorizontal()"
          i18n-aria-label
          aria-label="Toggle horizontal bars"
          i18n-matTooltip
          matTooltip="Horizontal bars"
          (click)="toggleOrientation()"
        >
          <mat-icon class="horizontal-bar-icon" aria-hidden="true">bar_chart</mat-icon>
        </button>

        <button
          type="button"
          [class.active]="isSwapped()"
          [attr.aria-pressed]="isSwapped()"
          i18n-aria-label
          aria-label="Swap axes"
          i18n-matTooltip
          matTooltip="Swap axes"
          (click)="isSwapped.set(!isSwapped())"
        >
          <mat-icon aria-hidden="true">swap_horiz</mat-icon>
        </button>
      </ng-template>
    </app-chart-canvas>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BarChartComponent {
  readonly dataset = input.required<CategoricalSeriesDataset>();
  readonly stackedDataset = input<CategoricalSeriesDataset | undefined>(undefined);
  readonly stacked = input<boolean>(false);
  readonly swapAxes = input<boolean>(false);
  readonly title = input<string>('');
  readonly categoryAxisTitle = input<string>($localize`Category`);
  readonly valueAxisTitle = input<string>($localize`Records`);
  readonly seriesAxisTitle = input<string>($localize`Cohort`);
  readonly orientation = input<BarChartOrientation>('vertical');
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  protected readonly isStacked = linkedSignal(() => this.stacked());
  protected readonly isSwapped = linkedSignal(() => this.swapAxes());
  protected readonly currentOrientation = linkedSignal<BarChartOrientation>(() =>
    this.orientation(),
  );
  protected readonly isHorizontal = computed(() => this.currentOrientation() === 'horizontal');

  private readonly effectiveDataset = computed<CategoricalSeriesDataset>(() => {
    const raw = this.isStacked() ? (this.stackedDataset() ?? this.dataset()) : this.dataset();
    return this.isSwapped() ? transposeDataset(raw) : raw;
  });

  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { categories, series } = this.effectiveDataset();
    const options = this.displayOptions();
    const colors = resolveChartColors(options, series.length);
    const stacked = this.isStacked();
    const isHorizontal = this.isHorizontal();
    const activeCategoryTitle = this.isSwapped()
      ? this.seriesAxisTitle()
      : this.categoryAxisTitle();
    const showLegend = options.showLegend && series.length > 1;
    const hasTitle = Boolean(this.title());

    const categoryAxis = resolveCategoryAxis({
      categories,
      title: activeCategoryTitle,
      showTitle: options.showAxisTitles,
      isHorizontalAxis: !isHorizontal,
    });

    const valueAxis = resolveValueAxis({
      title: this.valueAxisTitle(),
      showTitle: options.showAxisTitles,
      showGridLines: options.showGridLines,
      isHorizontalAxis: isHorizontal,
    });

    return {
      animationDurationUpdate: 260,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(this.title()),
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        show: showLegend,
        type: 'scroll',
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
      series: series.map((item, index) => ({
        name: item.name,
        type: 'bar',
        stack: stacked ? 'total' : undefined,
        barGap: '0%',
        data: item.data,
        barMaxWidth: 88,
        universalTransition: true,
        emphasis: { focus: 'series' },
        itemStyle: {
          color: colors[index % colors.length],
          borderRadius: stacked ? 0 : isHorizontal ? [0, 3, 3, 0] : [3, 3, 0, 0],
        },
        label: {
          show: options.showDataLabels,
          position: stacked ? 'inside' : isHorizontal ? 'right' : 'top',
        },
      })),
    };
  });

  /**
   * Toggles bar chart orientation between vertical columns and horizontal bars.
   */
  protected toggleOrientation(): void {
    this.currentOrientation.update((current) =>
      current === 'vertical' ? 'horizontal' : 'vertical',
    );
  }
}

function transposeDataset(dataset: CategoricalSeriesDataset): CategoricalSeriesDataset {
  const { categories, series } = dataset;
  const transposedSeries: ScalarSeries[] = categories.map((label, categoryIdx) => ({
    id: label,
    name: label,
    data: series.map((s) => s.data[categoryIdx] ?? 0),
  }));

  return {
    categories: series.map((s) => s.name),
    series: transposedSeries,
  };
}
