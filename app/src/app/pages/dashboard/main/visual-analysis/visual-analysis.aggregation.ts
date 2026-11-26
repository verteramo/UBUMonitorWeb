/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LogRecord } from '@core/models/log-record';
import {
  extractLogModuleId,
  extractLogParticipantId,
  extractLogSectionId,
  toEventCompositeKey,
} from '@core/utils/log-attributes.util';
import { MetricId, MetricsCategory } from '@pages/dashboard/sidenav/metrics/metrics.store';

/** Granularity options for grouping log timestamps into discrete time buckets. */
export type TimeBucketGranularity = 'day' | 'week' | 'month';

/** Shared context required to aggregate log records across participants and metrics. */
export type LogAggregationContext = {
  logs: readonly LogRecord[];
  category: MetricsCategory;
  metricIds: ReadonlySet<MetricId>;
  metricLabelById: ReadonlyMap<MetricId, string>;
  eventIdByKey: ReadonlyMap<string, number>;
};

/** Named grouping of participant identifiers used for cohort comparisons. */
export type ParticipantCohort = {
  id: string | number;
  name: string;
  participantIds: ReadonlySet<number>;
};

/** Dense count matrix indexed by participant identifier and metric column. */
export type ParticipantMetricMatrix = {
  participantIds: number[];
  metricIds: MetricId[];
  metricLabels: string[];
  countsByParticipant: Map<number, number[]>;
};

/** 3D count structure indexed by participant identifier, time bucket, and metric column. */
export type TimeMetricCube = {
  bucketKeys: string[];
  metricIds: MetricId[];
  metricLabels: string[];
  countsByParticipant: Map<number, number[][]>;
};

/**
 * Resolves the metric identifier associated with a log record according to the active category.
 *
 * @param log Log record to evaluate.
 * @param category Active metrics category.
 * @param eventIdByKey Composite key lookup map for event-based metrics.
 * @returns Resolved {@link MetricId}, or `null` if the log does not map to a metric in `category`.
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
      return extractLogSectionId(log.attributes);
    case 'modules':
      return extractLogModuleId(log.attributes);
    default:
      return null;
  }
}

/**
 * Aggregates log counts into a {@link ParticipantMetricMatrix} for the given participant universe.
 *
 * @param ctx Log records, active category, and metric definitions.
 * @param universeParticipantIds Set of participant IDs to include in the resulting matrix.
 * @returns Populated {@link ParticipantMetricMatrix} with zero-initialized rows for participants without matches.
 */
export function aggregateParticipantMetricMatrix(
  ctx: LogAggregationContext,
  universeParticipantIds: ReadonlySet<number>,
): ParticipantMetricMatrix {
  const { participantIds, metricIds, metricLabels, metricIndex } = initAxis(
    ctx,
    universeParticipantIds,
  );
  if (metricIds.length === 0 || participantIds.length === 0) {
    return { participantIds, metricIds, metricLabels, countsByParticipant: new Map() };
  }

  const countsByParticipant = new Map<number, number[]>(
    participantIds.map((id) => [id, new Array<number>(metricIds.length).fill(0)]),
  );

  for (const log of ctx.logs) {
    const participantId = extractLogParticipantId(log.attributes);
    const row = participantId !== null ? countsByParticipant.get(participantId) : undefined;
    if (!row) {
      continue;
    }

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const columnIndex = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (columnIndex !== undefined) {
      row[columnIndex] += 1;
    }
  }

  return {
    participantIds,
    metricIds,
    metricLabels,
    countsByParticipant,
  };
}

/**
 * Aggregates log counts into a {@link TimeMetricCube} grouped by participant, time bucket, and metric.
 *
 * @param ctx Log records, active category, and metric definitions.
 * @param universeParticipantIds Set of participant IDs to include in the resulting cube.
 * @param granularity Time bucket granularity (`'day'`, `'week'`, or `'month'`). Defaults to `'day'`.
 * @returns Populated {@link TimeMetricCube} with sorted bucket keys and dense per-participant matrices.
 */
export function aggregateTimeMetricCube(
  ctx: LogAggregationContext,
  universeParticipantIds: ReadonlySet<number>,
  granularity: TimeBucketGranularity = 'day',
): TimeMetricCube {
  const { participantIds, metricIds, metricLabels, metricIndex } = initAxis(
    ctx,
    universeParticipantIds,
  );
  if (metricIds.length === 0 || participantIds.length === 0 || ctx.logs.length === 0) {
    return { bucketKeys: [], metricIds, metricLabels, countsByParticipant: new Map() };
  }

  const metricCount = metricIds.length;
  const sparseByParticipant = new Map<number, Map<string, number[]>>(
    participantIds.map((id) => [id, new Map()]),
  );
  const bucketSet = new Set<string>();

  for (const log of ctx.logs) {
    const participantId = extractLogParticipantId(log.attributes);
    const participantBuckets =
      participantId !== null ? sparseByParticipant.get(participantId) : undefined;
    if (!participantBuckets) {
      continue;
    }

    const metricId = resolveLogMetricId(log, ctx.category, ctx.eventIdByKey);
    const metricIdx = metricId !== null ? metricIndex.get(metricId) : undefined;
    if (metricIdx === undefined) {
      continue;
    }

    const bucket = toTimeBucketKey(log.timestamp, granularity);
    bucketSet.add(bucket);

    let row = participantBuckets.get(bucket);
    if (!row) {
      row = new Array<number>(metricCount).fill(0);
      participantBuckets.set(bucket, row);
    }
    row[metricIdx] += 1;
  }

  const bucketKeys = Array.from(bucketSet).sort();
  const countsByParticipant = new Map<number, number[][]>();

  for (const [participantId, participantBuckets] of sparseByParticipant) {
    countsByParticipant.set(
      participantId,
      bucketKeys.map(
        (key) => participantBuckets.get(key) ?? new Array<number>(metricCount).fill(0),
      ),
    );
  }

  return { bucketKeys, metricIds, metricLabels, countsByParticipant };
}

/**
 * Initializes ordered participant/metric axes and a metric-to-column lookup map.
 *
 * @param ctx Aggregation context supplying metric IDs and labels.
 * @param universeParticipantIds Set of participant IDs forming the participant axis.
 * @returns Axis arrays and index lookup for fast column resolution.
 */
function initAxis(ctx: LogAggregationContext, universeParticipantIds: ReadonlySet<number>) {
  const metricIds = Array.from(ctx.metricIds);
  const metricLabels = metricIds.map((id) => ctx.metricLabelById.get(id) ?? String(id));
  const participantIds = Array.from(universeParticipantIds);
  const metricIndex = new Map<MetricId, number>(metricIds.map((id, idx) => [id, idx]));
  return { participantIds, metricIds, metricLabels, metricIndex };
}

/**
 * Formats a Unix epoch timestamp (in seconds) into a UTC bucket key for the specified granularity.
 *
 * @param timestampSeconds Unix timestamp in seconds.
 * @param granularity Target time bucket granularity.
 * @returns Bucket key (`YYYY-MM-DD`, `YYYY-Www`, or `YYYY-MM`) in UTC.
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
