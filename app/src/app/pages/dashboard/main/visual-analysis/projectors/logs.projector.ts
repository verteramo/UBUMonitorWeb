/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { formatDate } from '@angular/common';
import { LogRecord } from '@core/models/log-record';
import {
  extractLogModuleId,
  extractLogSectionId,
  extractLogUserId,
  toEventCompositeKey,
} from '@core/utils/log-attributes.util';
import { MetricId, MetricsCategory } from '@pages/dashboard/sidenav/metrics/metrics.store';
import { TableColumn } from '../visualizations/data-table/data-table.component';
import { CategoricalSeriesDataset, ChartSeries } from '../visualizations/echarts/chart.config';

export type LogTableRow = {
  id: string;
  date: string;
  participant: string;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
};

export const LOG_TABLE_COLUMNS: readonly TableColumn[] = [
  { key: 'date', label: $localize`Date`, minWidth: 145 },
  { key: 'participant', label: $localize`Participant`, minWidth: 135 },
  { key: 'component', label: $localize`Component`, minWidth: 115 },
  { key: 'event', label: $localize`Event`, width: 260, minWidth: 140 },
  { key: 'origin', label: $localize`Origin`, minWidth: 85 },
  { key: 'ipAddress', label: $localize`IP Address`, minWidth: 115 },
];

export type LogAggregationContext = {
  logs: readonly LogRecord[];
  category: MetricsCategory;
  metricIds: ReadonlySet<MetricId>;
  metricLabelById: ReadonlyMap<MetricId, string>;
  eventIdByKey: ReadonlyMap<string, number>;
};

/**
 * Resolves the metric identifier associated with a log entry for the active category.
 */
export function resolveLogMetricId(
  log: LogRecord,
  category: MetricsCategory,
  eventIdByKey: ReadonlyMap<string, number>,
): MetricId | null {
  switch (category) {
    case 'components':
      return log.component;
    case 'events':
      return eventIdByKey.get(toEventCompositeKey(log.component, log.event)) ?? null;
    case 'sections':
      return extractLogSectionId(log);
    case 'modules':
      return extractLogModuleId(log);
    default:
      return null;
  }
}

/**
 * Aggregates log counts in O(N) into a `metrics × participants` categorical dataset.
 */
export function projectLogsToCategoricalDataset(
  ctx: LogAggregationContext & {
    participantIds: ReadonlySet<number>;
    participantNameById: ReadonlyMap<number, string>;
  },
): CategoricalSeriesDataset {
  const orderedMetrics = Array.from(ctx.metricIds);
  const orderedParticipants = Array.from(ctx.participantIds);

  if (orderedMetrics.length === 0 || orderedParticipants.length === 0) {
    return { categories: [], series: [] };
  }

  const metricIndex = new Map<MetricId, number>(orderedMetrics.map((id, i) => [id, i]));
  const countsByUser = new Map<number, number[]>(
    orderedParticipants.map((userId) => [userId, new Array<number>(orderedMetrics.length).fill(0)]),
  );

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    if (userId === null) continue;

    const userCounts = countsByUser.get(userId);
    if (!userCounts) continue;

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const categoryIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (categoryIdx !== undefined) {
      userCounts[categoryIdx] += 1;
    }
  }

  const series: ChartSeries[] = orderedParticipants.map((userId) => ({
    id: userId,
    name: ctx.participantNameById.get(userId) ?? String(userId),
    data: countsByUser.get(userId)!,
  }));

  return {
    categories: orderedMetrics.map((id) => ctx.metricLabelById.get(id) ?? String(id)),
    series,
  };
}

/**
 * Aggregates log counts in O(N) comparing `Selected users` vs. `Filtered users` per metric.
 */
export function projectLogsToCohortComparisonDataset(
  ctx: LogAggregationContext & {
    selectedParticipantIds: ReadonlySet<number>;
    filteredParticipantIds: ReadonlySet<number>;
  },
): CategoricalSeriesDataset {
  const orderedMetrics = Array.from(ctx.metricIds);

  if (
    orderedMetrics.length === 0 ||
    (ctx.selectedParticipantIds.size === 0 && ctx.filteredParticipantIds.size === 0)
  ) {
    return { categories: [], series: [] };
  }

  const metricIndex = new Map<MetricId, number>(orderedMetrics.map((id, i) => [id, i]));
  const selectedCounts = new Array<number>(orderedMetrics.length).fill(0);
  const filteredCounts = new Array<number>(orderedMetrics.length).fill(0);

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    if (userId === null) continue;

    const isSelected = ctx.selectedParticipantIds.has(userId);
    const isFiltered = ctx.filteredParticipantIds.has(userId);
    if (!isSelected && !isFiltered) continue;

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const categoryIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (categoryIdx === undefined) continue;

    if (isSelected) selectedCounts[categoryIdx] += 1;
    if (isFiltered) filteredCounts[categoryIdx] += 1;
  }

  return {
    categories: orderedMetrics.map((id) => ctx.metricLabelById.get(id) ?? String(id)),
    series: [
      { id: 'selected-users', name: $localize`Selected users`, data: selectedCounts },
      { id: 'filtered-users', name: $localize`Filtered users`, data: filteredCounts },
    ],
  };
}

/**
 * Projects raw filtered log records into localized, display-ready table rows.
 */
export function projectLogsToTableRows(
  logs: readonly LogRecord[],
  participantsById: ReadonlyMap<number, { fullName: string }>,
  locale: string,
): LogTableRow[] {
  return logs.map((log, index) => {
    const userId = extractLogUserId(log);
    const participant = userId !== null ? participantsById.get(userId) : undefined;

    return {
      id: `${log.timestamp}-${index}`,
      date: formatDate(log.timestamp * 1000, 'yyyy/MM/dd, HH:mm:ss', locale),
      participant: participant?.fullName ?? (userId !== null ? String(userId) : '-'),
      component: log.component,
      event: log.event,
      origin: log.origin,
      ipAddress: log.ipAddress,
    };
  });
}
