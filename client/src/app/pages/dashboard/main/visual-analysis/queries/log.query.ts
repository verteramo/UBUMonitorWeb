/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogEntry, MetricCategory, resolveLogMetricId } from '@core/models/log-entry';
import { Participant } from '@core/models/participant';
import { binarySearchSlice } from '@shared/utils/array.util';
import { rangeMsToSeconds, secondsToMs, TimestampRange } from '@shared/utils/date.util';
import { TimeAxisView } from './time-axis';

/*********************************************************************
 * Types
 ********************************************************************/

/**
 * Selection criteria applied across visual-analysis log entry queries, specifying
 * active `participantIds`, `metricCategory`, ordered `metricIds` set, and inclusive
 * Unix-millisecond `timestampRange` (`[startMs, endMs]`).
 */
export type LogEntryQueryCriteria = {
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
 * Internal match payload passed to the visitor callback in {@link queryLogEntries}.
 */
type LogEntryMatchContext = {
  entry: IndexedLogEntry;
  participantId: number;
  metricId: number;
};

/*********************************************************************
 * Query Helpers
 ********************************************************************/

/**
 * Scans descending-sorted log entries matching participants, metrics, and millisecond range,
 * invoking a callback for each matching entry.
 *
 * @param entries Descending-sorted course log entries (timestamps in Unix seconds).
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @param onMatch Visitor invoked for every matching log entry.
 */
function queryLogEntries(
  entries: readonly IndexedLogEntry[],
  criteria: LogEntryQueryCriteria,
  onMatch: (match: LogEntryMatchContext) => void,
): void {
  const { participantIds, metricCategory: category, metricIds, timestampRange: range } = criteria;
  if (participantIds.size === 0 || metricIds.size === 0 || entries.length === 0) return;

  const [startSec, endSec] = rangeMsToSeconds(range);
  const [startIndex, endIndex] = binarySearchSlice(
    entries,
    [endSec, startSec],
    ({ timestamp }) => timestamp,
    (a, b) => b - a,
  );

  for (let index = startIndex; index < endIndex; index++) {
    const entry = entries[index];
    const participantId = entry.attributes.userId;
    if (participantId === undefined || !participantIds.has(participantId)) continue;

    const metricId = resolveLogMetricId(entry, category);
    if (metricId !== undefined && metricIds.has(metricId)) {
      onMatch({ entry, participantId, metricId });
    }
  }
}

/*********************************************************************
 * Public Queries
 ********************************************************************/

/**
 * Checks in O(log N + K) with early exit whether at least one log entry matches
 * the active participants, metrics, and Unix-millisecond timestamp range.
 *
 * @param entries Descending-sorted course log entries (timestamps in Unix seconds).
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns `true` if at least one matching entry exists; otherwise `false`.
 */
export function hasMatchingLogs(
  entries: readonly IndexedLogEntry[],
  criteria: LogEntryQueryCriteria,
): boolean {
  const { participantIds, metricCategory: category, metricIds, timestampRange: range } = criteria;
  if (participantIds.size === 0 || metricIds.size === 0 || entries.length === 0) return false;

  const [startSec, endSec] = rangeMsToSeconds(range);
  const [startIndex, endIndex] = binarySearchSlice(
    entries,
    [endSec, startSec],
    ({ timestamp }) => timestamp,
    (a, b) => b - a,
  );

  for (let index = startIndex; index < endIndex; index++) {
    const entry = entries[index];
    const participantId = entry.attributes.userId;
    if (participantId === undefined || !participantIds.has(participantId)) continue;

    const metricId = resolveLogMetricId(entry, category);
    if (metricId !== undefined && metricIds.has(metricId)) {
      return true;
    }
  }

  return false;
}

/**
 * Filters log entries matching all participant, metric, and timestamp range criteria
 * while preserving descending chronological order.
 *
 * @param entries Descending-sorted course log entries.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Filtered array of {@link IndexedLogEntry} entries.
 */
export function queryFilteredLogs(
  entries: readonly IndexedLogEntry[],
  criteria: LogEntryQueryCriteria,
): IndexedLogEntry[] {
  const result: IndexedLogEntry[] = [];
  queryLogEntries(entries, criteria, ({ entry }) => result.push(entry));
  return result;
}

/**
 * Computes a participant-to-metric count matrix aligned positionally with
 * the insertion order of `criteria.metricIds` over the active timestamp range.
 *
 * @param entries Descending-sorted course log entries.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Map keyed by participant ID containing metric count vectors.
 */
export function queryParticipantMetricMatrix(
  entries: readonly IndexedLogEntry[],
  criteria: LogEntryQueryCriteria,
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

  queryLogEntries(entries, criteria, ({ participantId, metricId }) => {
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
 * @param entries Descending-sorted course log entries.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing `[metricIndex][bucketIndex]` count matrices.
 */
export function aggregateParticipantMetricBucketCube(
  entries: readonly IndexedLogEntry[],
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

  queryLogEntries(
    entries,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ entry, participantId, metricId }) => {
      const metricIdx = metricIndexMap.get(metricId);
      if (metricIdx === undefined) return;

      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(entry.timestamp));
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
 * @param entries Descending-sorted course log entries.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing per-bucket total count vectors.
 */
export function aggregateParticipantBucketCounts(
  entries: readonly IndexedLogEntry[],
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

  queryLogEntries(
    entries,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ entry, participantId }) => {
      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(entry.timestamp));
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
 * @param entries Descending-sorted course log entries.
 * @param criteria Participant, metric, and millisecond timestamp filter criteria.
 * @returns Array of {@link LogScatterEvent} entries in descending chronological order.
 */
export function queryScatterEvents(
  entries: readonly IndexedLogEntry[],
  criteria: LogEntryQueryCriteria,
): LogScatterEvent[] {
  const events: LogScatterEvent[] = [];

  queryLogEntries(entries, criteria, ({ entry, participantId, metricId }) => {
    events.push({
      timestampMs: secondsToMs(entry.timestamp),
      participantId,
      metricId,
    });
  });

  return events;
}

/**
 * Groups matching log timestamps (in Unix seconds) by participant ID and time-axis bucket index.
 *
 * @param entries Descending-sorted course log entries.
 * @param params Aggregation parameters including participants, metrics, millisecond range, and time-axis view.
 * @returns Map keyed by participant ID containing per-bucket Unix second timestamp arrays.
 */
export function queryBucketedTimestamps(
  entries: readonly IndexedLogEntry[],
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

  queryLogEntries(
    entries,
    {
      participantIds,
      metricCategory,
      metricIds,
      timestampRange,
    },
    ({ entry, participantId }) => {
      const bucketIdx = axisView.resolveBucketIndex(secondsToMs(entry.timestamp));
      if (bucketIdx >= 0) {
        grouped.get(participantId)![bucketIdx].push(entry.timestamp);
      }
    },
  );

  return grouped;
}
