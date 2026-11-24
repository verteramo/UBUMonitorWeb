/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LogRecord } from '@core/models/log-record';
import {
  extractLogModuleId,
  extractLogSectionId,
  extractLogUserId,
  toEventCompositeKey,
} from '@core/utils/log-attributes.util';
import { MetricId, MetricsCategory } from '@pages/dashboard/sidenav/metrics/metrics.store';

export type TimeBucketGranularity = 'day' | 'week' | 'month';

export type LogAggregationContext = {
  logs: readonly LogRecord[];
  category: MetricsCategory;
  metricIds: ReadonlySet<MetricId>;
  metricLabelById: ReadonlyMap<MetricId, string>;
  eventIdByKey: ReadonlyMap<string, number>;
};

export type UserCohort = {
  id: string | number;
  name: string;
  userIds: ReadonlySet<number>;
};

export type UserMetricMatrix = {
  userIds: number[];
  metricIds: MetricId[];
  metricLabels: string[];
  countsByUser: Map<number, number[]>;
};

export type TimeMetricCube = {
  bucketKeys: string[];
  metricIds: MetricId[];
  metricLabels: string[];
  countsByUser: Map<number, number[][]>;
};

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

export function aggregateUserMetricMatrix(
  ctx: LogAggregationContext,
  universeUserIds: ReadonlySet<number>,
): UserMetricMatrix {
  const { userIds, metricIds, metricLabels, metricIndex } = initAxis(ctx, universeUserIds);
  if (metricIds.length === 0 || userIds.length === 0) {
    return { userIds, metricIds, metricLabels, countsByUser: new Map() };
  }

  const countsByUser = new Map<number, number[]>(
    userIds.map((id) => [id, new Array<number>(metricIds.length).fill(0)]),
  );

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    const row = userId !== null ? countsByUser.get(userId) : undefined;
    if (!row) {
      continue;
    }

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const colIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (colIdx !== undefined) {
      row[colIdx] += 1;
    }
  }

  return { userIds, metricIds, metricLabels, countsByUser };
}

export function aggregateTimeMetricCube(
  ctx: LogAggregationContext,
  universeUserIds: ReadonlySet<number>,
  granularity: TimeBucketGranularity = 'day',
): TimeMetricCube {
  const { userIds, metricIds, metricLabels, metricIndex } = initAxis(ctx, universeUserIds);
  if (metricIds.length === 0 || userIds.length === 0 || ctx.logs.length === 0) {
    return { bucketKeys: [], metricIds, metricLabels, countsByUser: new Map() };
  }

  const metricCount = metricIds.length;
  const sparseByUser = new Map<number, Map<string, number[]>>(userIds.map((id) => [id, new Map()]));
  const bucketSet = new Set<string>();

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    const userBuckets = userId !== null ? sparseByUser.get(userId) : undefined;
    if (!userBuckets) {
      continue;
    }

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const metricIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (metricIdx === undefined) {
      continue;
    }

    const bucket = toTimeBucketKey(log.timestamp, granularity);
    bucketSet.add(bucket);

    let row = userBuckets.get(bucket);
    if (!row) {
      row = new Array<number>(metricCount).fill(0);
      userBuckets.set(bucket, row);
    }
    row[metricIdx] += 1;
  }

  const bucketKeys = Array.from(bucketSet).sort();
  const countsByUser = new Map<number, number[][]>();

  for (const [userId, userBuckets] of sparseByUser) {
    countsByUser.set(
      userId,
      bucketKeys.map((key) => userBuckets.get(key) ?? new Array<number>(metricCount).fill(0)),
    );
  }

  return { bucketKeys, metricIds, metricLabels, countsByUser };
}

function initAxis(ctx: LogAggregationContext, universeUserIds: ReadonlySet<number>) {
  const metricIds = Array.from(ctx.metricIds);
  const metricLabels = metricIds.map((id) => ctx.metricLabelById.get(id) ?? String(id));
  const userIds = Array.from(universeUserIds);
  const metricIndex = new Map<MetricId, number>(metricIds.map((id, idx) => [id, idx]));
  return { userIds, metricIds, metricLabels, metricIndex };
}

function toTimeBucketKey(timestampSeconds: number, granularity: TimeBucketGranularity): string {
  const date = new Date(timestampSeconds * 1000);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');

  if (granularity === 'month') {
    return `${year}-${month}`;
  }

  if (granularity === 'week') {
    const tmp = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
