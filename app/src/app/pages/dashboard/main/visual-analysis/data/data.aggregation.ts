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

/**
 * Supported chronological bucketing resolutions for time-based aggregations.
 */
export type TimeBucketGranularity = 'day' | 'week' | 'month';

/**
 * Immutable input context required to resolve and aggregate raw log entries
 * against the active metric taxonomy.
 */
export type LogAggregationContext = {
  /** Pre-filtered log records (e.g., already constrained by date range and origin). */
  logs: readonly LogRecord[];
  /** Active Moodle log dimension (`'components'`, `'events'`, `'sections'`, or `'modules'`). */
  category: MetricsCategory;
  /** Set of active metric identifiers to include in the aggregation output. */
  metricIds: ReadonlySet<MetricId>;
  /** Lookup map resolving each `MetricId` to its localized display label. */
  metricLabelById: ReadonlyMap<MetricId, string>;
  /** Lookup map resolving `"component::event"` composite keys to numeric event IDs. */
  eventIdByKey: ReadonlyMap<string, number>;
};

/**
 * Named subset of participants (e.g., Selected users, Filtered users, or a Moodle Group)
 * used by downstream projectors to group or compare aggregated metrics.
 */
export type UserCohort = {
  /** Stable cohort identifier. */
  id: string | number;
  /** Localized cohort name shown in legends and series labels. */
  name: string;
  /** Set of participant IDs belonging to this cohort. */
  userIds: ReadonlySet<number>;
};

/**
 * Dense intermediate `Users × Metrics` matrix computed in a single $O(N)$ pass over logs.
 *
 * Acts as the canonical intermediate representation for categorical, distribution,
 * heatmap, bivariate, and CSV projections without re-scanning raw log records.
 */
export type UserMetricMatrix = {
  /** Ordered list of participant IDs included in the matrix. */
  userIds: number[];
  /** Ordered list of active metric IDs defining the column axis. */
  metricIds: MetricId[];
  /** Localized labels aligned 1-to-1 with `metricIds`. */
  metricLabels: string[];
  /** Lookup from `userId` to a dense count array of length `metricIds.length`. */
  countsByUser: Map<number, number[]>;
};

/**
 * Sparse-bucketed intermediate `Users × TimeBuckets × Metrics` cube computed in $O(N)$.
 *
 * Acts as the canonical intermediate representation for temporal trends, cumulative curves,
 * and time-bucketed distributions.
 */
export type TimeMetricCube = {
  /** Chronologically sorted ISO-like bucket keys (`YYYY-MM-DD`, `YYYY-Www`, or `YYYY-MM`). */
  bucketKeys: string[];
  /** Ordered list of active metric IDs defining the inner axis. */
  metricIds: MetricId[];
  /** Localized labels aligned 1-to-1 with `metricIds`. */
  metricLabels: string[];
  /** Lookup from `userId` to a 2D count matrix indexed as `[bucketIndex][metricIndex]`. */
  countsByUser: Map<number, number[][]>;
};

/**
 * Resolves the metric identifier associated with a single log entry under the active category.
 *
 * @param log Raw Moodle log entry.
 * @param category Active metric grouping dimension.
 * @param eventIdByKey Composite key map used when `category === 'events'`.
 * @returns The resolved `MetricId`, or `null` if the log has no valid attribute for `category`.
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
 * Aggregates raw log records in $O(N)$ into a dense `Users × Metrics` matrix.
 *
 * Logs belonging to users outside `universeUserIds` or metrics outside `ctx.metricIds`
 * are ignored in constant time via hash lookups. Every user in `universeUserIds` is
 * guaranteed to have a zero-initialized row vector of length `ctx.metricIds.size`.
 *
 * @param ctx Active logs and metric resolution metadata.
 * @param universeUserIds Union of all participant IDs needed by downstream cohorts or views.
 * @returns Dense {@link UserMetricMatrix} ready for multi-shape projections.
 */
export function aggregateUserMetricMatrix(
  ctx: LogAggregationContext,
  universeUserIds: ReadonlySet<number>,
): UserMetricMatrix {
  const metricIds = Array.from(ctx.metricIds);
  const metricLabels = metricIds.map((id) => ctx.metricLabelById.get(id) ?? String(id));
  const userIds = Array.from(universeUserIds);

  if (metricIds.length === 0 || userIds.length === 0) {
    return { userIds, metricIds, metricLabels, countsByUser: new Map() };
  }

  const metricIndex = new Map<MetricId, number>(metricIds.map((id, idx) => [id, idx]));
  const countsByUser = new Map<number, number[]>(
    userIds.map((userId) => [userId, new Array<number>(metricIds.length).fill(0)]),
  );

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    if (userId === null) {
      continue;
    }

    const row = countsByUser.get(userId);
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

/**
 * Aggregates raw log records in $O(N + B \log B)$ into a `Users × TimeBuckets × Metrics` cube.
 *
 * Operates in two phases:
 * 1. Scans `ctx.logs` once to filter valid `(userId, metricId)` pairs, compute UTC bucket keys,
 *    and collect the active sorted timeline (`bucketKeys`).
 * 2. Populates dense `[bucketIndex][metricIndex]` matrices for every user in `universeUserIds`.
 *
 * @param ctx Active logs and metric resolution metadata.
 * @param universeUserIds Union of all participant IDs needed by downstream cohorts or views.
 * @param granularity Chronological grouping resolution (`'day'`, `'week'`, or `'month'`).
 * @returns Populated {@link TimeMetricCube} ready for temporal or distribution projections.
 */
export function aggregateTimeMetricCube(
  ctx: LogAggregationContext,
  universeUserIds: ReadonlySet<number>,
  granularity: TimeBucketGranularity = 'day',
): TimeMetricCube {
  const metricIds = Array.from(ctx.metricIds);
  const metricLabels = metricIds.map((id) => ctx.metricLabelById.get(id) ?? String(id));
  const userIds = Array.from(universeUserIds);

  if (metricIds.length === 0 || userIds.length === 0 || ctx.logs.length === 0) {
    return { bucketKeys: [], metricIds, metricLabels, countsByUser: new Map() };
  }

  const metricIndex = new Map<MetricId, number>(metricIds.map((id, idx) => [id, idx]));
  const bucketSet = new Set<string>();
  const parsedEntries: { userId: number; bucket: string; metricIdx: number }[] = [];

  for (const log of ctx.logs) {
    const userId = extractLogUserId(log);
    if (userId === null || !universeUserIds.has(userId)) {
      continue;
    }

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const metricIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (metricIdx === undefined) {
      continue;
    }

    const bucket = toTimeBucketKey(log.timestamp, granularity);
    bucketSet.add(bucket);
    parsedEntries.push({ userId, bucket, metricIdx });
  }

  const bucketKeys = Array.from(bucketSet).sort();
  const bucketIndex = new Map<string, number>(bucketKeys.map((key, idx) => [key, idx]));
  const bucketCount = bucketKeys.length;
  const metricCount = metricIds.length;

  const countsByUser = new Map<number, number[][]>(
    userIds.map((userId) => [
      userId,
      Array.from({ length: bucketCount }, () => new Array<number>(metricCount).fill(0)),
    ]),
  );

  for (const entry of parsedEntries) {
    const bIdx = bucketIndex.get(entry.bucket)!;
    countsByUser.get(entry.userId)![bIdx][entry.metricIdx] += 1;
  }

  return {
    bucketKeys,
    metricIds,
    metricLabels,
    countsByUser,
  };
}

/**
 * Formats a Unix epoch timestamp (in seconds) into a lexicographically sortable UTC bucket key.
 *
 * - `'day'`: `YYYY-MM-DD`
 * - `'week'`: ISO-8601 week `YYYY-Www` (Monday-anchored)
 * - `'month'`: `YYYY-MM`
 *
 * @param timestampSeconds Unix timestamp in seconds.
 * @param granularity Target bucket resolution.
 * @returns Lexicographically sortable UTC bucket key.
 */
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
