/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, Type } from '@angular/core';
import { MetricsCategory } from '@pages/dashboard/sidenav/metrics/metrics.store';

@Component({
  selector: 'app-empty-chart-placeholder',
  standalone: true,
  template: `
    <div
      style="display: flex; flex: 1; justify-content: center; align-items: center; height: 100%; color: var(--mat-sys-on-surface-variant); font-style: italic;"
    >
      Gráfico en desarrollo...
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class EmptyChartPlaceholderComponent {}

export const ChartGroups = [
  { id: 'data', label: $localize`Data` },
  { id: 'comparison', label: $localize`Comparison` },
  { id: 'distribution', label: $localize`Distribution` },
  { id: 'trend', label: $localize`Trend` },
  { id: 'correlation', label: $localize`Correlation` },
] as const;

export type ChartGroup = (typeof ChartGroups)[number]['id'];

export type ChartDefinition = {
  id: string;
  group: ChartGroup;
  icon: string;
  label: string;
  categories: readonly MetricsCategory[];
  loadComponent: () => Promise<Type<unknown>>;
};

const LOG_CATEGORIES: readonly MetricsCategory[] = ['components', 'events', 'sections', 'modules'];

const GRADE_CATEGORIES: readonly MetricsCategory[] = ['grades'];

export const ChartRegistry: ChartDefinition[] = [
  // --- DATA ---
  {
    group: 'data',
    id: 'table',
    icon: 'table_chart',
    label: $localize`Table`,
    categories: ['components', 'events', 'sections', 'modules', 'activities'],
    loadComponent: () => import('../charts/table.chart').then((m) => m.TableChart),
  },
  {
    group: 'data',
    id: 'heatmap',
    icon: 'grid_on',
    label: $localize`Heatmap`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },

  // --- COMPARISON ---
  {
    group: 'comparison',
    id: 'total',
    icon: 'bar_chart',
    label: $localize`Total`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'comparison',
    id: 'stacked-bars',
    icon: 'stacked_bar_chart',
    label: $localize`Stacked Bars`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'comparison',
    id: 'radar',
    icon: 'radar',
    label: $localize`Radar`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'comparison',
    id: 'grades',
    icon: 'leaderboard',
    label: $localize`Grades`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'comparison',
    id: 'grades-percentage',
    icon: 'percent',
    label: $localize`Grades %`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },

  // --- DISTRIBUTION ---
  {
    group: 'distribution',
    id: 'boxplot-elem',
    icon: 'candlestick_chart',
    label: $localize`Boxplot Elem.`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'distribution',
    id: 'violin-elem',
    icon: 'graphic_eq',
    label: $localize`Violin Elem.`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'distribution',
    id: 'boxplot-time',
    icon: 'schedule',
    label: $localize`Boxplot Time`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'distribution',
    id: 'violin-time',
    icon: 'av_timer',
    label: $localize`Violin Time`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'distribution',
    id: 'boxplot',
    icon: 'candlestick_chart',
    label: $localize`Boxplot`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'distribution',
    id: 'violin',
    icon: 'graphic_eq',
    label: $localize`Violin`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },

  // --- TREND ---
  {
    group: 'trend',
    id: 'accumulated',
    icon: 'show_chart',
    label: $localize`Accumulated`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'trend',
    id: 'relative-accumulated',
    icon: 'stacked_line_chart',
    label: $localize`Relative Accumulated`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'trend',
    id: 'session',
    icon: 'timeline',
    label: $localize`Session`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'trend',
    id: 'lines',
    icon: 'show_chart',
    label: $localize`Lines`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'trend',
    id: 'cohort-flow',
    icon: 'waterfall_chart',
    label: $localize`Cohort Flow`,
    categories: GRADE_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },

  // --- CORRELATION ---
  {
    group: 'correlation',
    id: 'scatter',
    icon: 'scatter_plot',
    label: $localize`Scatter`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
  {
    group: 'correlation',
    id: 'user-scatter',
    icon: 'bubble_chart',
    label: $localize`User Scatter`,
    categories: LOG_CATEGORIES,
    loadComponent: () => Promise.resolve(EmptyChartPlaceholderComponent),
  },
];
