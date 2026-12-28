/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, Type } from '@angular/core';
import { MetricCategory } from '@core/models/log-entry';
import { ParticipantCohort } from '@pages/dashboard/sidenav/participants/participants.store';
import { queryDistributionDataset } from './queries/distribution.query';
import { queryParticipantMetricMatrix } from './queries/log.query';
import {
  queryCumulativeLineDataset,
  queryHeatmapDataset,
  queryScatterDataset,
  queryStackedBarDataset,
} from './queries/series.query';
import { querySessionDataset } from './queries/session.query';
import { LogTableRow, queryTabularDataset } from './queries/tabular.query';
import { TimeGrouping } from './queries/time-axis';
import { VisOptions, VisQueryContext } from './vis.store';
import { EChartsTableDataset } from './visualizations/chart-canvas/chart-canvas.config';
import { DataTableComponent } from './visualizations/data-table/data-table.component';
import { TabularColumn } from './visualizations/data-table/data-table.store';
import { BarChartComponent } from './visualizations/echarts/bar.chart';
import { BoxplotChartComponent } from './visualizations/echarts/boxplot.chart';
import { CumulativeLineChartComponent } from './visualizations/echarts/cumulative-line.chart';
import { HeatmapChartComponent } from './visualizations/echarts/heatmap.chart';
import { ScatterTimelineChartComponent } from './visualizations/echarts/scatter-timeline.chart';
import { SessionChartComponent } from './visualizations/echarts/session.chart';
import { StackedBarChartComponent } from './visualizations/echarts/stacked-bar.chart';
import { ViolinChartComponent } from './visualizations/echarts/violin.chart';

export type { LogTableRow };

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/**
 * Top-level visualization navigation groups displayed in the visualization selector.
 */
export const VisGroups = [
  { id: 'data', label: $localize`:@@dashboard.data:Data` },
  { id: 'comparison', label: $localize`:@@dashboard.comparison:Comparison` },
  { id: 'distribution', label: $localize`:@@dashboard.distribution:Distribution` },
  { id: 'trend', label: $localize`:@@dashboard.trend:Trend` },
  { id: 'correlation', label: $localize`:@@dashboard.correlation:Correlation` },
] as const;

/* Union of valid visualization group identifiers. */
export type VisGroup = (typeof VisGroups)[number]['id'];

/* Feature flags declaring which toolbar controls and options apply to a visualization. */
export type VisCapabilities = {
  dateRange: boolean;
  timeGrouping: boolean;
  maxScale: boolean;
  sessionTimeout: boolean;
  filteredCohortToggle: boolean;
  groupCohortsToggle: boolean;
  horizontalOrientation: boolean;
};

/* Registry metadata and input-builder definition for a visual analysis view. */
export type VisDefinition = {
  id: string;
  group: VisGroup;
  icon: string;
  label: string;
  categories: readonly MetricCategory[];
  capabilities: VisCapabilities | ((options: VisOptions) => VisCapabilities);
  component: Type<unknown>;
  buildInputs?: (ctx: VisQueryContext) => Record<string, unknown>;
};

const TABLE_COLUMNS: readonly TabularColumn[] = [
  { key: 'participant', label: $localize`:@@common.participant:Participant`, sticky: true },
  { key: 'timestamp', label: $localize`:@@common.time:Time`, type: 'timestamp' },
  { key: 'component', label: $localize`:@@dashboard.component:Component` },
  { key: 'event', label: $localize`:@@dashboard.event:Event` },
  { key: 'origin', label: $localize`:@@dashboard.origin:Origin` },
  { key: 'ipAddress', label: $localize`:@@dashboard.ipAddress:IP Address` },
];

const TIME_GROUPING_AXIS_LABELS: Record<TimeGrouping, string> = {
  all: $localize`:@@common.total:Total`,
  day: $localize`:@@common.day:Day`,
  week: $localize`:@@common.week:Week`,
  month: $localize`:@@common.month:Month`,
  hour: $localize`:@@common.hour:Hour`,
  weekday: $localize`:@@common.weekday:Weekday`,
};

const ALL_CATEGORIES: readonly MetricCategory[] = ['components', 'events', 'sections', 'modules'];

const BASE_CAPS: VisCapabilities = {
  dateRange: true,
  timeGrouping: false,
  maxScale: false,
  sessionTimeout: false,
  filteredCohortToggle: false,
  groupCohortsToggle: false,
  horizontalOrientation: false,
};

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Evaluates static or option-dependent {@link VisCapabilities} for a visualization definition.
 *
 * @param definition Target visualization metadata entry.
 * @param options Active visualization display options.
 * @returns Resolved {@link VisCapabilities} flags.
 */
export function resolveVisualizationCapabilities(
  definition: VisDefinition,
  options: VisOptions,
): VisCapabilities {
  return typeof definition.capabilities === 'function'
    ? definition.capabilities(options)
    : definition.capabilities;
}

/**
 * Filters comparison cohorts according to active visibility toggles in {@link VisQueryContext.options}.
 *
 * @param ctx Immutable visualization query context snapshot.
 * @returns Visible {@link ParticipantCohort} entries.
 */
function resolveVisibleCohorts(ctx: VisQueryContext): readonly ParticipantCohort[] {
  return ctx.comparisonCohorts.filter((cohort) => {
    if (cohort.id === 'cohort:effective') {
      return true;
    }
    if (cohort.id === 'cohort:filtered') {
      return ctx.options.showFilteredCohort;
    }
    return ctx.options.showGroupCohorts;
  });
}

/**
 * Aggregates a participant-by-metric count matrix into a 2D {@link EChartsTableDataset}
 * with one numeric column per visible {@link ParticipantCohort}.
 *
 * @param matrix Map from participant ID to per-metric count vectors.
 * @param metricIds Ordered set of active metric identifiers.
 * @param metricLabelMap Lookup map associating each metric identifier with its display label.
 * @param cohorts Visible participant cohorts to aggregate.
 * @returns Formatted {@link EChartsTableDataset}.
 */
function mapMatrixToCohortTable(
  matrix: ReadonlyMap<number, number[]>,
  metricIds: ReadonlySet<number>,
  metricLabelMap: ReadonlyMap<number, string>,
  cohorts: readonly ParticipantCohort[],
): EChartsTableDataset {
  const orderedMetricIds = [...metricIds];
  const seriesNames = cohorts.map((cohort) => cohort.name);
  const dimensions = ['metric', ...seriesNames];
  const cohortTotalsByMetric: number[][] = cohorts.map((cohort) => {
    const totals = new Array<number>(orderedMetricIds.length).fill(0);
    for (const participantId of cohort.participantIds) {
      const counts = matrix.get(participantId);
      if (!counts) continue;
      for (let metricIndex = 0; metricIndex < orderedMetricIds.length; metricIndex++) {
        totals[metricIndex] += counts[metricIndex];
      }
    }
    return totals;
  });

  const source = orderedMetricIds.map((metricId, metricIndex) => [
    metricLabelMap.get(metricId) ?? `#${metricId}`,
    ...cohortTotalsByMetric.map((totals) => totals[metricIndex]),
  ]);

  return { dimensions, seriesNames, source };
}

/**
 * Builds component inputs shared by Boxplot and Violin distribution charts.
 *
 * @param ctx Immutable visualization query context snapshot.
 * @returns Input bindings dictionary for distribution chart components.
 */
function buildDistributionInputs(ctx: VisQueryContext): Record<string, unknown> {
  const axis = ctx.options.distributionAxis;
  const effectiveGrouping: TimeGrouping = ctx.timeGrouping === 'all' ? 'day' : ctx.timeGrouping;

  return {
    dataset: queryDistributionDataset(ctx.dataset.entries, {
      axis,
      cohorts: resolveVisibleCohorts(ctx),
      universeParticipantIds: ctx.universeParticipantIds,
      participantMap: ctx.dataset.participantMap,
      metricCategory: ctx.category,
      metricIds: ctx.effectiveMetricIds,
      metricLabelMap: ctx.metricLabelMap,
      timestampRange: ctx.effectiveRange,
      timeGrouping: effectiveGrouping,
      locale: ctx.locale,
    }),
    distributionAxis: axis,
    maxScale: ctx.maxScale,
    categoryAxisTitle:
      axis === 'time' ? TIME_GROUPING_AXIS_LABELS[effectiveGrouping] : ctx.activeCategoryLabel,
    valueAxisTitle: $localize`:@@common.entries:Entries`,
    displayOptions: ctx.options,
  };
}

/**
 * Creates a {@link VisDefinition} entry for distribution visualizations (Boxplot / Violin).
 *
 * @param id Unique visualization identifier.
 * @param icon Material icon identifier.
 * @param label Localized display label.
 * @param component Angular component class rendering the chart.
 * @returns Configured {@link VisDefinition}.
 */
function createDistributionDefinition(
  id: string,
  icon: string,
  label: string,
  component: Type<unknown>,
): VisDefinition {
  return {
    group: 'distribution',
    id,
    icon,
    label,
    categories: ALL_CATEGORIES,
    capabilities: (opts) => ({
      ...BASE_CAPS,
      timeGrouping: opts.distributionAxis === 'time',
      maxScale: opts.distributionAxis === 'time',
      groupCohortsToggle: true,
      horizontalOrientation: true,
    }),
    component,
    buildInputs: buildDistributionInputs,
  };
}

/**
 * Builds component inputs for absolute and relative cumulative trajectory line charts.
 *
 * @param ctx Immutable visualization query context snapshot.
 * @param mode Cumulative trajectory calculation mode (`'absolute'` or `'relative'`).
 * @returns Input bindings dictionary for {@link CumulativeLineChartComponent}.
 */
function buildCumulativeInputs(
  ctx: VisQueryContext,
  mode: 'absolute' | 'relative',
): Record<string, unknown> {
  const effectiveGrouping: TimeGrouping = ctx.timeGrouping === 'all' ? 'day' : ctx.timeGrouping;

  return {
    dataset: queryCumulativeLineDataset(ctx.dataset.entries, {
      mode,
      selectedParticipantIds: ctx.effectiveParticipantIds,
      filteredParticipantIds: ctx.filteredParticipantIds,
      participantMap: ctx.dataset.participantMap,
      metricCategory: ctx.category,
      metricIds: ctx.effectiveMetricIds,
      timestampRange: ctx.effectiveRange,
      timeGrouping: effectiveGrouping,
      locale: ctx.locale,
    }),
    mode,
    maxScale: ctx.maxScale,
    categoryAxisTitle: TIME_GROUPING_AXIS_LABELS[effectiveGrouping],
    valueAxisTitle: $localize`:@@common.entries:Entries`,
    displayOptions: ctx.options,
  };
}

/**
 * Builds component inputs for participant-grouped and element-grouped scatter timeline charts.
 *
 * @param ctx Immutable visualization query context snapshot.
 * @param mode Scatter grouping mode (`'by-participant'` or `'by-element'`).
 * @returns Input bindings dictionary for {@link ScatterTimelineChartComponent}.
 */
function buildScatterInputs(
  ctx: VisQueryContext,
  mode: 'by-participant' | 'by-element',
): Record<string, unknown> {
  return {
    dataset: queryScatterDataset(ctx.dataset.entries, {
      mode,
      selectedParticipantIds: ctx.effectiveParticipantIds,
      participantMap: ctx.dataset.participantMap,
      metricCategory: ctx.category,
      metricIds: ctx.effectiveMetricIds,
      metricNameMap: ctx.metricLabelMap,
      timestampRange: ctx.effectiveRange,
    }),
    mode,
    displayOptions: ctx.options,
  };
}

/*********************************************************************
 * Component & Registry
 ********************************************************************/

/**
 * Fallback placeholder component displayed for visualizations without an active implementation.
 */
@Component({
  selector: 'app-empty-vis',
  standalone: true,
  template: `<span i18n="@@dashboard.visualizationUnderDevelopment">Visualization under development...</span>`,
  styles: `
    :host {
      display: flex;
      flex: 1;
      justify-content: center;
      align-items: center;
      height: 100%;
      color: var(--mat-sys-on-surface-variant);
      font-style: italic;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyVisComponent {}

/**
 * Ordered catalog of all available visual-analysis views and their input builders.
 */
export const VisualizationRegistry: readonly VisDefinition[] = [
  {
    group: 'data',
    id: 'table',
    icon: 'table_chart',
    label: $localize`:@@dashboard.table:Table`,
    categories: ALL_CATEGORIES,
    capabilities: BASE_CAPS,
    component: DataTableComponent,
    buildInputs: (ctx) => ({
      columns: TABLE_COLUMNS,
      rows: queryTabularDataset(ctx.dataset.entries, {
        selectedParticipantIds: ctx.effectiveParticipantIds,
        participantMap: ctx.dataset.participantMap,
        metricCategory: ctx.category,
        metricIds: ctx.effectiveMetricIds,
        timestampRange: ctx.effectiveRange,
      }).rows,
    }),
  },
  {
    group: 'comparison',
    id: 'total',
    icon: 'bar_chart',
    label: $localize`:@@common.total:Total`,
    categories: ALL_CATEGORIES,
    capabilities: {
      ...BASE_CAPS,
      filteredCohortToggle: true,
      groupCohortsToggle: true,
      horizontalOrientation: true,
    },
    component: BarChartComponent,
    buildInputs: (ctx) => ({
      dataset: mapMatrixToCohortTable(
        queryParticipantMetricMatrix(ctx.dataset.entries, {
          participantIds: ctx.universeParticipantIds,
          metricCategory: ctx.category,
          metricIds: ctx.effectiveMetricIds,
          timestampRange: ctx.effectiveRange,
        }),
        ctx.effectiveMetricIds,
        ctx.metricLabelMap,
        resolveVisibleCohorts(ctx),
      ),
      categoryAxisTitle: ctx.activeCategoryLabel,
      valueAxisTitle: $localize`:@@common.entries:Entries`,
      seriesAxisTitle: $localize`:@@common.cohort:Cohort`,
      displayOptions: ctx.options,
    }),
  },
  {
    group: 'comparison',
    id: 'stacked',
    icon: 'stacked_bar_chart',
    label: $localize`:@@dashboard.stacked:Stacked`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS, timeGrouping: true, maxScale: true },
    component: StackedBarChartComponent,
    buildInputs: (ctx) => ({
      dataset: queryStackedBarDataset(ctx.dataset.entries, {
        selectedParticipantIds: ctx.effectiveParticipantIds,
        filteredParticipantIds: ctx.filteredParticipantIds,
        participantMap: ctx.dataset.participantMap,
        metricCategory: ctx.category,
        metricIds: ctx.effectiveMetricIds,
        metricLabelMap: ctx.metricLabelMap,
        timestampRange: ctx.effectiveRange,
        timeGrouping: ctx.timeGrouping,
        locale: ctx.locale,
      }),
      metricCount: ctx.effectiveMetricIds.size,
      maxScale: ctx.maxScale,
      categoryAxisTitle: TIME_GROUPING_AXIS_LABELS[ctx.timeGrouping],
      valueAxisTitle: $localize`:@@common.entries:Entries`,
      displayOptions: ctx.options,
    }),
  },
  createDistributionDefinition(
    'boxplot',
    'candlestick_chart',
    $localize`:@@dashboard.boxplot:Boxplot`,
    BoxplotChartComponent,
  ),
  createDistributionDefinition('violin', 'graphic_eq', $localize`:@@dashboard.violin:Violin`, ViolinChartComponent),
  {
    group: 'correlation',
    id: 'heatmap',
    icon: 'grid_on',
    label: $localize`:@@dashboard.heatmap:Heatmap`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS, timeGrouping: true, maxScale: true },
    component: HeatmapChartComponent,
    buildInputs: (ctx) => {
      const effectiveGrouping: TimeGrouping = ctx.timeGrouping === 'all' ? 'day' : ctx.timeGrouping;

      return {
        dataset: queryHeatmapDataset(ctx.dataset.entries, {
          selectedParticipantIds: ctx.effectiveParticipantIds,
          participantMap: ctx.dataset.participantMap,
          metricCategory: ctx.category,
          metricIds: ctx.effectiveMetricIds,
          timestampRange: ctx.effectiveRange,
          timeGrouping: effectiveGrouping,
          locale: ctx.locale,
        }),
        maxScale: ctx.maxScale,
        categoryAxisTitle: TIME_GROUPING_AXIS_LABELS[effectiveGrouping],
        displayOptions: ctx.options,
      };
    },
  },
  {
    group: 'trend',
    id: 'cumulative',
    icon: 'show_chart',
    label: $localize`:@@dashboard.cumulative:Cumulative`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS, timeGrouping: true, maxScale: true },
    component: CumulativeLineChartComponent,
    buildInputs: (ctx) => buildCumulativeInputs(ctx, 'absolute'),
  },
  {
    group: 'trend',
    id: 'relative-cumulative',
    icon: 'ssid_chart',
    label: $localize`:@@dashboard.relative:Relative`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS, timeGrouping: true, maxScale: true },
    component: CumulativeLineChartComponent,
    buildInputs: (ctx) => buildCumulativeInputs(ctx, 'relative'),
  },
  {
    group: 'correlation',
    id: 'scatter',
    icon: 'scatter_plot',
    label: $localize`:@@dashboard.scatter:Scatter`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS },
    component: ScatterTimelineChartComponent,
    buildInputs: (ctx) => buildScatterInputs(ctx, 'by-participant'),
  },
  {
    group: 'correlation',
    id: 'scatter-user',
    icon: 'bubble_chart',
    label: $localize`:@@dashboard.userScatter:User scatter`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS },
    component: ScatterTimelineChartComponent,
    buildInputs: (ctx) => buildScatterInputs(ctx, 'by-element'),
  },
  {
    group: 'data',
    id: 'session',
    icon: 'schedule',
    label: $localize`:@@dashboard.session:Session`,
    categories: ALL_CATEGORIES,
    capabilities: { ...BASE_CAPS, timeGrouping: true, maxScale: true },
    component: SessionChartComponent,
    buildInputs: (ctx) => {
      const effectiveGrouping: TimeGrouping = ctx.timeGrouping === 'all' ? 'day' : ctx.timeGrouping;
      const sessionTimeoutMinutes = ctx.sessionTimeoutMinutes ?? 60;

      return {
        dataset: querySessionDataset(ctx.dataset.entries, {
          selectedParticipantIds: ctx.effectiveParticipantIds,
          participantMap: ctx.dataset.participantMap,
          metricCategory: ctx.category,
          metricIds: ctx.effectiveMetricIds,
          timestampRange: ctx.effectiveRange,
          timeGrouping: effectiveGrouping,
          locale: ctx.locale,
          sessionTimeoutMinutes,
        }),
        sessionTimeoutMinutes,
        maxScale: ctx.maxScale,
        categoryAxisTitle: TIME_GROUPING_AXIS_LABELS[effectiveGrouping],
        displayOptions: ctx.options,
      };
    },
  },
];
