/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, Type } from '@angular/core';
import { MetricsCategory } from '@pages/dashboard/sidenav/metrics/metrics.store';
import { LOG_TABLE_COLUMNS, projectLogRecordsToRows } from '../data/tabular.projection';
import { VisualProjector } from '../visual-analysis.store';
import { DataTableComponent } from './data-table/data-table.component';

@Component({
  selector: 'app-empty-visualization-placeholder',
  standalone: true,
  template: `<span i18n>Visualization under development...</span>`,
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
class EmptyVisualizationPlaceholderComponent {}

export const VisualizationGroups = [
  { id: 'data', label: $localize`Data` },
  { id: 'comparison', label: $localize`Comparison` },
  { id: 'distribution', label: $localize`Distribution` },
  { id: 'trend', label: $localize`Trend` },
  { id: 'correlation', label: $localize`Correlation` },
] as const;

export type VisualizationGroup = (typeof VisualizationGroups)[number]['id'];

/** Metadata, component type, and input builder for a registered visualization. */
export type VisualizationDefinition = {
  id: string;
  group: VisualizationGroup;
  icon: string;
  label: string;
  categories: readonly MetricsCategory[];
  component: Type<unknown>;
  buildInputs?: (project: VisualProjector) => Record<string, unknown>;
};

const LOG_CATEGORIES: readonly MetricsCategory[] = ['components', 'events', 'sections', 'modules'];
const GRADE_CATEGORIES: readonly MetricsCategory[] = ['grades'];
const ACTIVITY_CATEGORIES: readonly MetricsCategory[] = ['activities'];

export const VisualizationRegistry: readonly VisualizationDefinition[] = [
  /****************************************************************************
   * Data
   ****************************************************************************/
  {
    group: 'data',
    id: 'table',
    icon: 'table_chart',
    label: $localize`Table`,
    categories: [...LOG_CATEGORIES, ...ACTIVITY_CATEGORIES],
    component: DataTableComponent,
    buildInputs: (project) => ({
      columns: LOG_TABLE_COLUMNS,
      rows: project(
        ({ filteredLogs, participantsById }) =>
          projectLogRecordsToRows(filteredLogs, participantsById),
        [],
      ),
    }),
  },

  /****************************************************************************
   * Comparison
   ****************************************************************************/
  {
    group: 'comparison',
    id: 'bar',
    icon: 'bar_chart',
    label: $localize`Bar`,
    categories: [...LOG_CATEGORIES, ...GRADE_CATEGORIES],
    component: EmptyVisualizationPlaceholderComponent,
  },
  {
    group: 'comparison',
    id: 'radar',
    icon: 'radar',
    label: $localize`Radar`,
    categories: GRADE_CATEGORIES,
    component: EmptyVisualizationPlaceholderComponent,
  },

  /****************************************************************************
   * Distribution
   ****************************************************************************/
  {
    group: 'distribution',
    id: 'boxplot',
    icon: 'candlestick_chart',
    label: $localize`Boxplot`,
    categories: [...LOG_CATEGORIES, ...GRADE_CATEGORIES],
    component: EmptyVisualizationPlaceholderComponent,
  },
  {
    group: 'distribution',
    id: 'violin',
    icon: 'graphic_eq',
    label: $localize`Violin`,
    categories: [...LOG_CATEGORIES, ...GRADE_CATEGORIES],
    component: EmptyVisualizationPlaceholderComponent,
  },

  /****************************************************************************
   * Trend
   ****************************************************************************/
  {
    group: 'trend',
    id: 'line',
    icon: 'show_chart',
    label: $localize`Line`,
    categories: [...LOG_CATEGORIES, ...GRADE_CATEGORIES],
    component: EmptyVisualizationPlaceholderComponent,
  },
  {
    group: 'trend',
    id: 'session',
    icon: 'timeline',
    label: $localize`Session`,
    categories: LOG_CATEGORIES,
    component: EmptyVisualizationPlaceholderComponent,
  },
  {
    group: 'trend',
    id: 'cohort-flow',
    icon: 'waterfall_chart',
    label: $localize`Cohort Flow`,
    categories: GRADE_CATEGORIES,
    component: EmptyVisualizationPlaceholderComponent,
  },

  /****************************************************************************
   * Correlation
   ****************************************************************************/
  {
    group: 'correlation',
    id: 'heatmap',
    icon: 'grid_on',
    label: $localize`Heatmap`,
    categories: LOG_CATEGORIES,
    component: EmptyVisualizationPlaceholderComponent,
  },
  {
    group: 'correlation',
    id: 'scatter',
    icon: 'scatter_plot',
    label: $localize`Scatter`,
    categories: LOG_CATEGORIES,
    component: EmptyVisualizationPlaceholderComponent,
  },
];
