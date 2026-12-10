/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogRecord, MetricCategory, resolveLogMetricId } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { binarySearchSlice } from '@shared/utils/array.util';
import { rangeMsToSeconds, secondsToMs, TimestampRange } from '@shared/utils/date.util';
import { TimeAxisView } from './time-axis';

/*********************************************************************
 * Types
 ********************************************************************/

/**
 * Selection criteria applied across visual-analysis log record queries, specifying
 * active `participantIds`, `metricCategory`, ordered `metricIds` set, and inclusive
 * Unix-millisecond `timestampRange` (`[startMs, endMs]`).
 */
export type LogRecordQueryCriteria = {
  participantIds: ReadonlySet<number>;
  metricCategory: MetricCategory;
  metricIds: ReadonlySet<number>;
  timestampRange: TimestampRange;
};

/**
 * Parameters for aggregating log counts across `participantIds`, `metricCategory`,
 * ordered `metricIds` set, `timestampRange` in Unix milliseconds, and `axisView` bucket resolution.
 */
export type LogBucketAggregationParams = {
  participantIds: ReadonlySet<number>;
  metricCategory: MetricCategory;
  metricIds: ReadonlySet<number>;
  timestampRange: TimestampRange;
  axisView: TimeAxisView;
};

/**
 * Participant entry paired with a display `label` for chart axes and legends.
 */
export type ParticipantLabelEntry = {
  userId: number;
  label: string;
};

/**
 * Discrete log event projected in Unix milliseconds (`timestampMs`) for scatter visualizations.
 */
export type LogScatterEvent = {
  timestampMs: number;
  participantId: number;
  metricId: number;
};

/**
 * Internal match payload passed to the visitor callback in {@link queryLogRecords}.
 */
type LogRecordMatchContext = {
  record: IndexedLogRecord;
  participantId: number;
  metricId: number;
};

/*********************************************************************
 * Query Helpers
 ********************************************************************/

/**
 * Scans descending-sorted log records matching participants, metrics, and millisecond range,
 * invoking a callback for each matching entry.
 *
 * @param records Descending-sorted course log records (timestamps in Unix seconds).
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @param onMatch Visitor invoked for every matching log record.
 */
function queryLogRecords(
  records: readonly IndexedLogRecord[],
  criteria: LogRecordQueryCriteria,
  onMatch: (match: LogRecordMatchContext) => void,
): void {
  const { participantIds, metricCategory: category, metricIds, timestampRange: range } = criteria;
  if (participantIds.size === 0 || metricIds.size === 0 || records.length === 0) return;

  const [startSec, endSec] = rangeMsToSeconds(range);
  const [startIndex, endIndex] = binarySearchSlice(
    records,
    [endSec, startSec],
    ({ timestamp }) => timestamp,
    (a, b) => b - a,
  );

  for (let index = startIndex; index < endIndex; index++) {
    const record = records[index];
    const participantId = record.attributes.userId;
    if (participantId === undefined || !participantIds.has(participantId)) continue;

    const metricId = resolveLogMetricId(record, category);
    if (metricId !== undefined && metricIds.has(metricId)) {
      onMatch({ record, participantId, metricId });
    }
  }
}

/*********************************************************************
 * Public Queries
 ********************************************************************/

/**
 * Checks in O(log N + K) with early exit whether at least one log record matches
 * the active participants, metrics, and Unix-millisecond timestamp range.
 *
 * @param records Descending-sorted course log records (timestamps in Unix seconds).
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns `true` if at least one matching record exists; otherwise `false`.
 */
export function hasMatchingLogs(
  records: readonly IndexedLogRecord[],
  criteria: LogRecordQueryCriteria,
): boolean {
  const { participantIds, metricCategory: category, metricIds, timestampRange: range } = criteria;
  if (participantIds.size === 0 || metricIds.size === 0 || records.length === 0) return false;

  const [startSec, endSec] = rangeMsToSeconds(range);
  const [startIndex, endIndex] = binarySearchSlice(
    records,
    [endSec, startSec],
    ({ timestamp }) => timestamp,
    (a, b) => b - a,
  );

  for (let index = startIndex; index < endIndex; index++) {
    const record = records[index];
    const participantId = record.attributes.userId;
    if (participantId === undefined || !participantIds.has(participantId)) continue;

    const metricId = resolveLogMetricId(record, category);
    if (metricId !== undefined && metricIds.has(metricId)) {
      return true;
    }
  }

  return false;
}

/**
 * Filters log records matching all participant, metric, and timestamp range criteria
 * while preserving descending chronological order.
 *
 * @param records Descending-sorted course log records.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Filtered array of {@link IndexedLogRecord} entries.
 */
export function queryFilteredLogs(
  records: readonly IndexedLogRecord[],
  criteria: LogRecordQueryCriteria,
): IndexedLogRecord[] {
  const result: IndexedLogRecord[] = [];
  queryLogRecords(records, criteria, ({ record }) => result.push(record));
  return result;
}

/**
 * Computes a participant-to-metric count matrix aligned positionally with
 * the insertion order of `criteria.metricIds` over the active timestamp range.
 *
 * @param records Descending-sorted course log records.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Map keyed by participant ID containing metric count vectors.
 */
export function queryParticipantMetricMatrix(
  records: readonly IndexedLogRecord[],
  criteria: LogRecordQueryCriteria,
): Map<number, number[]> {
  const { participantIds, metricIds } = criteria;
  const metricCount = metricIds.size;
  const metricIndexMap = new Map<number, number>();
  let position = 0;
  for (const id of metricIds) {
    metricIndexMap.set(id, position++);
  }

  const matrix = new Map<number, number[]>();
  for (const id of participantIds) {
    matrix.set(id, new Array<number>(metricCount).fill(0));
  }

  queryLogRecords(records, criteria, ({ participantId, metricId }) => {
    const metricIndex = metricIndexMap.get(metricId);
    if (metricIndex !== undefined) {
      matrix.get(participantId)![metricIndex]++;
    }
  });

  return matrix;
}

/**
 * Maps ordered participant identifiers to display entries using each participant's full name.
 *
 * @param participantIds Ordered iterable of participant identifiers.
 * @param participantMap Lookup map of enrolled participants keyed by user identifier.
 * @returns Array of {@link ParticipantLabelEntry} entries preserving input order.
 */
export function buildParticipantLabels(
  participantIds: Iterable<number>,
  participantMap: ReadonlyMap<number, Participant>,
): ParticipantLabelEntry[] {
  const result: ParticipantLabelEntry[] = [];

  for (const userId of participantIds) {
    result.push({
      userId,
      label: participantMap.get(userId)?.fullName ?? `#${userId}`,
    });
  }

  return result;
}

/**
 * Aggregates matching log counts into a 3D cube indexed by participant ID, metric index,
 * and time-axis bucket index.
 *
 * @param records Descending-sorted course log records.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing `[metricIndex][bucketIndex]` count matrices.
 */
export function aggregateParticipantMetricBucketCube(
  records: readonly IndexedLogRecord[],
  params: LogBucketAggregationParams,
): Map<number, number[][]> {
  const { participantIds, metricCategory, metricIds, timestampRange, axisView } = params;
  const { bucketCount } = axisView;

  const metricCount = metricIds.size;
  const metricIndexMap = new Map<number, number>();
  let position = 0;
  for (const id of metricIds) {
    metricIndexMap.set(id, position++);
  }

  const cube = new Map<number, number[][]>();
  for (const userId of participantIds) {
    cube.set(
      userId,
      Array.from({ length: metricCount }, () => new Array<number>(bucketCount).fill(0)),
    );
  }

  if (bucketCount === 0 || metricCount === 0 || participantIds.size === 0) {
    return cube;
  }

  queryLogRecords(
    records,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ record, participantId, metricId }) => {
      const metricIdx = metricIndexMap.get(metricId);
      if (metricIdx === undefined) return;

      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(record.timestamp));
      if (bucketIdx >= 0) {
        cube.get(participantId)![metricIdx][bucketIdx] += 1;
      }
    },
  );

  return cube;
}

/**
 * Aggregates total matching log counts per participant across time-axis buckets
 * in a single pass without intermediate 3D allocations.
 *
 * @param records Descending-sorted course log records.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing per-bucket total count vectors.
 */
export function aggregateParticipantBucketCounts(
  records: readonly IndexedLogRecord[],
  params: LogBucketAggregationParams,
): Map<number, number[]> {
  const { participantIds, metricCategory, metricIds, timestampRange, axisView } = params;
  const { bucketCount } = axisView;

  const totals = new Map<number, number[]>();
  for (const userId of participantIds) {
    totals.set(userId, new Array<number>(bucketCount).fill(0));
  }

  if (bucketCount === 0 || metricIds.size === 0 || participantIds.size === 0) {
    return totals;
  }

  queryLogRecords(
    records,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ record, participantId }) => {
      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(record.timestamp));
      if (bucketIdx >= 0) {
        totals.get(participantId)![bucketIdx] += 1;
      }
    },
  );

  return totals;
}

/**
 * Extracts discrete matching log events with Unix-millisecond timestamps for scatter plots.
 *
 * @param records Descending-sorted course log records.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Array of {@link LogScatterEvent} entries in descending chronological order.
 */
export function queryScatterEvents(
  records: readonly IndexedLogRecord[],
  criteria: LogRecordQueryCriteria,
): LogScatterEvent[] {
  const events: LogScatterEvent[] = [];

  queryLogRecords(records, criteria, ({ record, participantId, metricId }) => {
    events.push({
      timestampMs: secondsToMs(record.timestamp),
      participantId,
      metricId,
    });
  });

  return events;
}

/**
 * Groups matching log timestamps (in Unix seconds) by participant ID and time-axis bucket index.
 *
 * @param records Descending-sorted course log records.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing per-bucket Unix second timestamp arrays.
 */
export function queryBucketedTimestamps(
  records: readonly IndexedLogRecord[],
  params: LogBucketAggregationParams,
): Map<number, number[][]> {
  const { participantIds, metricCategory, metricIds, timestampRange, axisView } = params;
  const { bucketCount } = axisView;

  const grouped = new Map<number, number[][]>();
  for (const userId of participantIds) {
    grouped.set(
      userId,
      Array.from({ length: bucketCount }, () => []),
    );
  }

  if (bucketCount === 0 || metricIds.size === 0 || participantIds.size === 0) {
    return grouped;
  }

  queryLogRecords(
    records,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ record, participantId }) => {
      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(record.timestamp));
      if (bucketIdx >= 0) {
        grouped.get(participantId)![bucketIdx].push(record.timestamp);
      }
    },
  );

  return grouped;
}
