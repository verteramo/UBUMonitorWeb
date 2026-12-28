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
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NumberInputComponent } from '@shared/components/number-input.component';
import { TabularExportData } from '@shared/utils/export.util';
import * as echarts from 'echarts';
import {
  DistributionDataset,
  formatStat,
  resolveCohortBandGeometry,
} from '../../queries/distribution.query';
import { VisualAnalysisStore } from '../../vis.store';
import {
  ChartCanvasComponent,
  ChartCanvasControlsDirective,
} from '../chart-canvas/chart-canvas.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  buildDistributionBaseOption,
} from '../chart-canvas/chart-canvas.config';
import {
  ChartCanvasTooltipRenderer,
  buildDistributionStatsTooltip,
} from '../chart-canvas/chart-canvas.tooltip';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Boxplot distribution visualization supporting both Element and Time axes,
 * multi-cohort grouping, median notches, mean/±SD markers, and jittered user points
 * with emphasized outlier markers.
 */
@Component({
  selector: 'app-boxplot-chart',
  standalone: true,
  imports: [
    MatIconModule,
    MatTooltipModule,
    ChartCanvasComponent,
    ChartCanvasControlsDirective,
    NumberInputComponent,
  ],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }

    .chart-icon-chip {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 1.5px;
      height: 28px;
      padding: 2px 3px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--mat-sys-outline);
      background-color: var(--app-workspace-surface);
    }

    .horizontal-bar-icon {
      transform: rotate(90deg);
    }
  `,
  template: `
    <ng-template appChartCanvasControls>
      <div
        class="app-icon-group chart-icon-chip"
        role="group"
        i18n-aria-label="@@dashboard.boxplotOptions"
        aria-label="Boxplot options"
      >
        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="isTimeMode()"
          [attr.aria-pressed]="isTimeMode()"
          i18n-aria-label="@@common.groupDistributionByTime"
          aria-label="Group distribution by time"
          i18n-matTooltip="@@common.groupByTime"
          matTooltip="Group by time"
          (click)="toggleDistributionAxis()"
        >
          <mat-icon aria-hidden="true">schedule</mat-icon>
        </button>

        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="isHorizontal()"
          [attr.aria-pressed]="isHorizontal()"
          i18n-aria-label="@@common.horizontal"
          aria-label="Horizontal"
          i18n-matTooltip="@@common.horizontal"
          matTooltip="Horizontal"
          (click)="toggleOrientation()"
        >
          <mat-icon class="horizontal-bar-icon" aria-hidden="true">bar_chart</mat-icon>
        </button>

        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="notched()"
          [attr.aria-pressed]="notched()"
          i18n-aria-label="@@common.toggleMedianNotch"
          aria-label="Toggle median notch"
          i18n-matTooltip="@@common.toggleMedianNotch"
          matTooltip="Toggle median notch"
          (click)="notched.set(!notched())"
        >
          <mat-icon aria-hidden="true">compress</mat-icon>
        </button>

        <button
          type="button"
          class="filterbar-toggle"
          [class.active]="showStdDev()"
          [attr.aria-pressed]="showStdDev()"
          i18n-aria-label="@@dashboard.toggleMeanAndStandard"
          aria-label="Toggle mean and standard deviation"
          i18n-matTooltip="@@dashboard.toggleMeanAndSd"
          matTooltip="Toggle mean and ±SD"
          (click)="showStdDev.set(!showStdDev())"
        >
          <mat-icon aria-hidden="true">functions</mat-icon>
        </button>
      </div>

      <app-number-input
        [(value)]="maxScale"
        icon="vertical_align_top"
        [min]="1"
        [step]="1"
        [nullable]="true"
        [disabled]="!isTimeMode()"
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
export class BoxplotChartComponent {
  private readonly visStore = inject(VisualAnalysisStore, { optional: true });
  private readonly tooltipRenderer = inject(ChartCanvasTooltipRenderer);

  /** Distribution statistics and jittered points grouped by cohort and category. */
  readonly dataset = input.required<DistributionDataset>();

  /** Active distribution grouping mode (`'element'` or `'time'`). */
  readonly distributionAxis = model<'element' | 'time'>('element');

  /** Optional upper scale bound used in time grouping mode. */
  readonly maxScale = model<number | null>(null);

  /** Optional chart title displayed above the plot area. */
  readonly title = input<string>('');

  /** Label for the category axis. */
  readonly categoryAxisTitle = input<string>($localize`:@@common.category:Category`);

  /** Label for the numeric value axis. */
  readonly valueAxisTitle = input<string>($localize`:@@common.entries:Entries`);

  /** Shared chart visual display options. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Chart-specific toolbar controls projected into the workspace filterbar. */
  readonly controlsTemplate = viewChild(ChartCanvasControlsDirective, { read: TemplateRef });

  protected readonly isTimeMode = computed(() => this.distributionAxis() === 'time');
  protected readonly isHorizontal = signal<boolean>(false);
  protected readonly notched = signal<boolean>(false);
  protected readonly showStdDev = signal<boolean>(false);

  /** Structured statistical summary projection per cohort and category for CSV/JSON export. */
  protected readonly exportData = computed<TabularExportData>(() => {
    const { categories, cohorts } = this.dataset();
    const headers = [
      $localize`:@@common.cohort:Cohort`,
      this.categoryAxisTitle(),
      'N',
      $localize`:@@common.min:Min`,
      $localize`:@@dashboard.whiskerMin:Whisker Min`,
      'Q1',
      $localize`:@@common.median:Median`,
      'Q3',
      $localize`:@@dashboard.whiskerMax:Whisker Max`,
      $localize`:@@common.max:Max`,
      $localize`:@@common.mean:Mean`,
      $localize`:@@common.sd:SD`,
    ];
    const keys = [
      'cohort',
      'category',
      'n',
      'min',
      'whiskerMin',
      'q1',
      'median',
      'q3',
      'whiskerMax',
      'max',
      'mean',
      'sd',
    ];
    const rows: unknown[][] = [];

    for (const cohort of cohorts) {
      for (let catIdx = 0; catIdx < categories.length; catIdx++) {
        const stats = cohort.statsByCategory[catIdx];
        if (!stats) continue;
        rows.push([
          cohort.cohortName,
          categories[catIdx] ?? '',
          stats.count,
          stats.min,
          stats.whiskerMin,
          stats.q1,
          stats.median,
          stats.q3,
          stats.whiskerMax,
          stats.max,
          stats.mean,
          stats.sd,
        ]);
      }
    }

    return { headers, keys, rows };
  });

  /** Switches between element and time distribution modes and syncs with the store. */
  protected toggleDistributionAxis(): void {
    const next = this.distributionAxis() === 'element' ? 'time' : 'element';
    this.distributionAxis.set(next);
    this.visStore?.patchOptions({ distributionAxis: next });
  }

  /** Toggles chart orientation between vertical and horizontal. */
  protected toggleOrientation(): void {
    this.isHorizontal.update((current) => !current);
  }

  /** Reactive ECharts option rendering boxplots, notches, ±SD markers, and user scatter points. */
  protected readonly chartOption = computed<echarts.EChartsOption>(() => {
    const { categories, cohorts } = this.dataset();
    const options = this.displayOptions();
    const isHorizontal = this.isHorizontal();
    const isNotched = this.notched();
    const includeSd = this.showStdDev();
    const cohortNames = cohorts.map((c) => c.cohortName);

    const { colors, baseOption } = buildDistributionBaseOption({
      categories,
      cohortNames,
      isHorizontal,
      categoryAxisTitle: this.categoryAxisTitle(),
      valueAxisTitle: this.valueAxisTitle(),
      maxScale: this.isTimeMode() ? this.maxScale() : null,
      title: this.title(),
      displayOptions: options,
    });

    const cohortCount = Math.max(cohorts.length, 1);
    const series: echarts.SeriesOption[] = [];

    cohorts.forEach((cohort, cohortIdx) => {
      const color = colors[cohortIdx % colors.length];
      const { centerOffset, halfWidth } = resolveCohortBandGeometry(cohortIdx, cohortCount);

      const boxItems: { value: [number, number] }[] = [];
      for (let catIdx = 0; catIdx < categories.length; catIdx++) {
        const stats = cohort.statsByCategory[catIdx];
        if (!stats) continue;
        boxItems.push({
          value: isHorizontal ? [stats.median, catIdx] : [catIdx, stats.median],
        });
      }

      series.push({
        name: cohort.cohortName,
        type: 'custom',
        coordinateSystem: 'cartesian2d',
        z: 3,
        itemStyle: { color },
        tooltip: {
          trigger: 'item',
          formatter: (raw: unknown) => {
            const dataIdx = (raw as { dataIndex?: number }).dataIndex;
            if (dataIdx === undefined) return '';
            const item = boxItems[dataIdx];
            if (!item) return '';
            const catIdx = isHorizontal ? item.value[1] : item.value[0];
            const stats = cohort.statsByCategory[catIdx];
            if (!stats) return '';

            return this.tooltipRenderer.render(
              buildDistributionStatsTooltip({
                categoryLabel: categories[catIdx] ?? '',
                cohortName: cohort.cohortName,
                color,
                stats,
                includeWhiskersAndSd: true,
              }),
            );
          },
        },
        renderItem: (params, api) => {
          const catIdx = isHorizontal ? Number(api.value(1)) : Number(api.value(0));
          const stats = cohort.statsByCategory[catIdx];
          if (!stats) return null;

          const toPixel = (val: number, bandOffset: number): [number, number] => {
            const coord = api.coord(
              isHorizontal ? [val, catIdx + bandOffset] : [catIdx + bandOffset, val],
            );
            return [coord[0], coord[1]];
          };

          const [pxWMin, pyWMin] = toPixel(stats.whiskerMin, centerOffset);
          const [pxWMax, pyWMax] = toPixel(stats.whiskerMax, centerOffset);
          const [pxQ1, pyQ1] = toPixel(stats.q1, centerOffset);
          const [pxMed, pyMed] = toPixel(stats.median, centerOffset);
          const [pxQ3, pyQ3] = toPixel(stats.q3, centerOffset);
          const [pxNotchLow, pyNotchLow] = toPixel(stats.notchLow, centerOffset);
          const [pxNotchHigh, pyNotchHigh] = toPixel(stats.notchHigh, centerOffset);

          const [pxBandMin, pyBandMin] = toPixel(stats.median, centerOffset - halfWidth);
          const [pxBandMax, pyBandMax] = toPixel(stats.median, centerOffset + halfWidth);

          const children: NonNullable<echarts.CustomSeriesRenderItemReturn>[] = [];
          if (isHorizontal) {
            const yTop = Math.min(pyBandMin, pyBandMax);
            const yBottom = Math.max(pyBandMin, pyBandMax);
            const yCenter = (yTop + yBottom) / 2;
            const yCapTop = yCenter - (yBottom - yTop) * 0.35;
            const yCapBottom = yCenter + (yBottom - yTop) * 0.35;
            const notchIndent = (yBottom - yTop) * 0.22;

            const boxPoints = isNotched
              ? [
                  [pxQ1, yTop],
                  [pxNotchLow, yTop],
                  [pxMed, yTop + notchIndent],
                  [pxNotchHigh, yTop],
                  [pxQ3, yTop],
                  [pxQ3, yBottom],
                  [pxNotchHigh, yBottom],
                  [pxMed, yBottom - notchIndent],
                  [pxNotchLow, yBottom],
                  [pxQ1, yBottom],
                ]
              : [
                  [pxQ1, yTop],
                  [pxQ3, yTop],
                  [pxQ3, yBottom],
                  [pxQ1, yBottom],
                ];

            children.push(
              {
                type: 'polygon',
                shape: { points: boxPoints },
                style: {
                  fill: color,
                  fillOpacity: 0.22,
                  stroke: color,
                  lineWidth: 1.3,
                },
              },
              {
                type: 'line',
                shape: {
                  x1: pxMed,
                  y1: isNotched ? yTop + notchIndent : yTop,
                  x2: pxMed,
                  y2: isNotched ? yBottom - notchIndent : yBottom,
                },
                style: { stroke: color, lineWidth: 1.8 },
              },
              {
                type: 'line',
                shape: { x1: pxWMin, y1: yCenter, x2: pxQ1, y2: yCenter },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: pxQ3, y1: yCenter, x2: pxWMax, y2: yCenter },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: pxWMin, y1: yCapTop, x2: pxWMin, y2: yCapBottom },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: pxWMax, y1: yCapTop, x2: pxWMax, y2: yCapBottom },
                style: { stroke: color, lineWidth: 1.1 },
              },
            );

            if (includeSd) {
              const [pxMean] = toPixel(stats.mean, centerOffset);
              const [pxSdLow] = toPixel(Math.max(0, stats.mean - stats.sd), centerOffset);
              const [pxSdHigh] = toPixel(stats.mean + stats.sd, centerOffset);
              const r = 4;

              children.push(
                {
                  type: 'line',
                  shape: { x1: pxSdLow, y1: yCenter, x2: pxSdHigh, y2: yCenter },
                  style: { stroke: color, lineWidth: 1.3, lineDash: [3, 2] },
                },
                {
                  type: 'polygon',
                  shape: {
                    points: [
                      [pxMean, yCenter - r],
                      [pxMean + r, yCenter],
                      [pxMean, yCenter + r],
                      [pxMean - r, yCenter],
                    ],
                  },
                  style: { fill: 'none', stroke: color, lineWidth: 1.5 },
                },
              );
            }
          } else {
            const xLeft = Math.min(pxBandMin, pxBandMax);
            const xRight = Math.max(pxBandMin, pxBandMax);
            const xCenter = (xLeft + xRight) / 2;
            const xCapLeft = xCenter - (xRight - xLeft) * 0.35;
            const xCapRight = xCenter + (xRight - xLeft) * 0.35;
            const notchIndent = (xRight - xLeft) * 0.22;

            const boxPoints = isNotched
              ? [
                  [xLeft, pyQ3],
                  [xLeft, pyNotchHigh],
                  [xLeft + notchIndent, pyMed],
                  [xLeft, pyNotchLow],
                  [xLeft, pyQ1],
                  [xRight, pyQ1],
                  [xRight, pyNotchLow],
                  [xRight - notchIndent, pyMed],
                  [xRight, pyNotchHigh],
                  [xRight, pyQ3],
                ]
              : [
                  [xLeft, pyQ3],
                  [xLeft, pyQ1],
                  [xRight, pyQ1],
                  [xRight, pyQ3],
                ];

            children.push(
              {
                type: 'polygon',
                shape: { points: boxPoints },
                style: {
                  fill: color,
                  fillOpacity: 0.22,
                  stroke: color,
                  lineWidth: 1.3,
                },
              },
              {
                type: 'line',
                shape: {
                  x1: isNotched ? xLeft + notchIndent : xLeft,
                  y1: pyMed,
                  x2: isNotched ? xRight - notchIndent : xRight,
                  y2: pyMed,
                },
                style: { stroke: color, lineWidth: 1.8 },
              },
              {
                type: 'line',
                shape: { x1: xCenter, y1: pyWMax, x2: xCenter, y2: pyQ3 },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: xCenter, y1: pyQ1, x2: xCenter, y2: pyWMin },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: xCapLeft, y1: pyWMax, x2: xCapRight, y2: pyWMax },
                style: { stroke: color, lineWidth: 1.1 },
              },
              {
                type: 'line',
                shape: { x1: xCapLeft, y1: pyWMin, x2: xCapRight, y2: pyWMin },
                style: { stroke: color, lineWidth: 1.1 },
              },
            );

            if (includeSd) {
              const [, pyMean] = toPixel(stats.mean, centerOffset);
              const [, pySdLow] = toPixel(Math.max(0, stats.mean - stats.sd), centerOffset);
              const [, pySdHigh] = toPixel(stats.mean + stats.sd, centerOffset);
              const r = 4;

              children.push(
                {
                  type: 'line',
                  shape: { x1: xCenter, y1: pySdLow, x2: xCenter, y2: pySdHigh },
                  style: { stroke: color, lineWidth: 1.3, lineDash: [3, 2] },
                },
                {
                  type: 'polygon',
                  shape: {
                    points: [
                      [xCenter, pyMean - r],
                      [xCenter + r, pyMean],
                      [xCenter, pyMean + r],
                      [xCenter - r, pyMean],
                    ],
                  },
                  style: { fill: 'none', stroke: color, lineWidth: 1.5 },
                },
              );
            }
          }

          return { type: 'group', children };
        },
        data: boxItems,
      });

      const scatterData: {
        value: [number, number];
        userName: string;
        categoryLabel: string;
        rawVal: number;
        isOutlier: boolean;
        symbolSize: number;
      }[] = [];

      for (let catIdx = 0; catIdx < categories.length; catIdx++) {
        const points = cohort.pointsByCategory[catIdx] ?? [];
        for (const pt of points) {
          const jitteredCat = catIdx + centerOffset + pt.jitterOffset * halfWidth * 0.78;
          scatterData.push({
            value: isHorizontal ? [pt.value, jitteredCat] : [jitteredCat, pt.value],
            userName: pt.userName,
            categoryLabel: categories[catIdx] ?? '',
            rawVal: pt.value,
            isOutlier: pt.isOutlier,
            symbolSize: pt.isOutlier ? 7 : 3.5,
          });
        }
      }

      series.push({
        name: cohort.cohortName,
        type: 'scatter',
        z: 5,
        itemStyle: { color, opacity: 0.9 },
        tooltip: {
          trigger: 'item',
          formatter: (raw: unknown) => {
            const data = (
              raw as {
                data?: {
                  userName: string;
                  categoryLabel: string;
                  rawVal: number;
                  isOutlier: boolean;
                };
              }
            ).data;
            if (!data) return '';

            return this.tooltipRenderer.render({
              title: data.categoryLabel,
              sections: [
                {
                  rows: [
                    {
                      marker: { color, shape: 'circle' },
                      label: data.userName,
                      value: formatStat(data.rawVal),
                      ...(data.isOutlier ? { suffix: `(${$localize`:@@dashboard.outlier:outlier`})` } : {}),
                    },
                  ],
                },
              ],
            });
          },
        },
        data: scatterData,
      });
    });

    return {
      ...baseOption,
      tooltip: { trigger: 'item' },
      series,
    };
  });
}
