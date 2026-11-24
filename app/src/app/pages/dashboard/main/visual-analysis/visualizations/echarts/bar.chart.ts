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
import { EChartsTableDataset } from '../../data/data.types';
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
  readonly dataset = input.required<EChartsTableDataset>();
  readonly stackedDataset = input<EChartsTableDataset | undefined>(undefined);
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

  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const activeTable = this.isStacked()
      ? (this.stackedDataset() ?? this.dataset())
      : this.dataset();
    const { seriesNames, source } = activeTable;
    const options = this.displayOptions();
    const swapped = this.isSwapped();
    const stacked = this.isStacked();
    const isHorizontal = this.isHorizontal();

    const activeSeriesNames = swapped ? source.map((row) => String(row[0] ?? '')) : seriesNames;
    const activeCategories = swapped ? seriesNames : source.map((row) => String(row[0] ?? ''));
    const colors = resolveChartColors(options, activeSeriesNames.length);
    const showLegend = options.showLegend && activeSeriesNames.length > 1;
    const hasTitle = Boolean(this.title());

    const categoryAxis = resolveCategoryAxis({
      categories: activeCategories,
      title: swapped ? this.seriesAxisTitle() : this.categoryAxisTitle(),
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
      dataset: {
        sourceHeader: true,
        source: [['category', ...seriesNames], ...source],
      },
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
      series: activeSeriesNames.map((name, index) => ({
        name,
        type: 'bar',
        seriesLayoutBy: swapped ? 'row' : 'column',
        stack: stacked ? 'total' : undefined,
        barGap: '0%',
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

  protected toggleOrientation(): void {
    this.currentOrientation.update((current) =>
      current === 'vertical' ? 'horizontal' : 'vertical',
    );
  }
}
