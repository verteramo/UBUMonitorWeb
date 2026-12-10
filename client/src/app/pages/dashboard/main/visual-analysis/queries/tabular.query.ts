/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogRecord, MetricCategory } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { TimestampRange } from '@shared/utils/date.util';
import { queryFilteredLogs } from './log.query';

/**
 * Projected log entry row displayed in the tabular visualization.
 */
export type LogTableRow = {
  participant: string;
  timestamp: number;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
};

/**
 * Dataset rendered by the tabular data visualization component.
 */
export type TabularDataset = {
  rows: readonly LogTableRow[];
};

/** Maximum number of projected tabular dataset snapshots retained in the LRU cache. */
const MAX_TABULAR_CACHE_ENTRIES = 8;

let cachedRecordsRef: readonly IndexedLogRecord[] | null = null;
const tabularDatasetCache = new Map<string, TabularDataset>();

/**
 * Projects a single indexed log record into a tabular display row.
 *
 * @param record Source indexed log record.
 * @param participantMap Lookup map of enrolled participants keyed by user identifier.
 * @returns Formatted {@link LogTableRow} entry.
 */
function projectLogToTableRow(
  record: IndexedLogRecord,
  participantMap: ReadonlyMap<number, Participant>,
): LogTableRow {
  const userId = record.attributes.userId;
  const participant =
    userId !== undefined ? (participantMap.get(userId)?.fullName ?? `#${userId}`) : '-';

  return {
    participant,
    timestamp: record.timestamp,
    component: record.component,
    event: record.event,
    origin: record.origin,
    ipAddress: record.ipAddress,
  };
}

/**
 * Wraps filtered log records in a lazy indexable proxy array so only accessed page slices
 * allocate {@link LogTableRow} objects while preserving full `readonly LogTableRow[]` compatibility.
 *
 * @param records Filtered log records matching the active query criteria.
 * @param participantMap Lookup map of enrolled participants keyed by user identifier.
 * @returns Lazy-projected {@link LogTableRow} array view.
 */
function createLazyTableRows(
  records: readonly IndexedLogRecord[],
  participantMap: ReadonlyMap<number, Participant>,
): readonly LogTableRow[] {
  const cache = new Array<LogTableRow | undefined>(records.length);

  return new Proxy(cache as LogTableRow[], {
    has(target, prop) {
      if (typeof prop === 'string') {
        const index = Number(prop);
        if (Number.isInteger(index) && index >= 0 && index < records.length) {
          return true;
        }
      }
      return Reflect.has(target, prop);
    },
    get(target, prop, receiver) {
      if (typeof prop === 'string') {
        const index = Number(prop);
        if (Number.isInteger(index) && index >= 0 && index < records.length) {
          let row = target[index];
          if (row === undefined) {
            row = projectLogToTableRow(records[index], participantMap);
            target[index] = row;
          }
          return row;
        }
      }
      return Reflect.get(target, prop, receiver);
    },
  });
}

/**
 * Builds a deterministic LRU cache key from category, time bounds, identifier sets, and participant count.
 *
 * @param category Active metric category.
 * @param range Effective Unix millisecond timestamp range `[startMs, endMs]`.
 * @param participantIds Effective participant identifier set.
 * @param metricIds Effective metric identifier set.
 * @param participantCount Total participant map size for invalidation.
 * @returns Unique string key representing the query signature.
 */
function buildTabularCacheKey(
  category: MetricCategory,
  range: TimestampRange,
  participantIds: ReadonlySet<number>,
  metricIds: ReadonlySet<number>,
  participantCount: number,
): string {
  const sortedParticipants = [...participantIds].sort((a, b) => a - b).join(',');
  const sortedMetrics = [...metricIds].sort((a, b) => a - b).join(',');
  return `${category}|${range[0]}..${range[1]}|p:${sortedParticipants}|m:${sortedMetrics}|n:${participantCount}`;
}

/**
 * Projects matching log records into an LRU-memoized {@link TabularDataset} for the data-table view.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying participants, participant lookup map, metrics, and millisecond time range.
 * @returns Memoized {@link TabularDataset} containing lazily projected {@link LogTableRow} items.
 */
export function queryTabularDataset(
  records: readonly IndexedLogRecord[],
  params: {
    selectedParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    timestampRange: TimestampRange;
  },
): TabularDataset {
  if (records !== cachedRecordsRef) {
    cachedRecordsRef = records;
    tabularDatasetCache.clear();
  }

  const { selectedParticipantIds, participantMap, metricCategory, metricIds, timestampRange } =
    params;

  const key = buildTabularCacheKey(
    metricCategory,
    timestampRange,
    selectedParticipantIds,
    metricIds,
    participantMap.size,
  );

  const hit = tabularDatasetCache.get(key);
  if (hit) {
    tabularDatasetCache.delete(key);
    tabularDatasetCache.set(key, hit);
    return hit;
  }

  const filtered = queryFilteredLogs(records, {
    participantIds: selectedParticipantIds,
    metricCategory,
    metricIds,
    timestampRange,
  });

  const dataset: TabularDataset = {
    rows: createLazyTableRows(filtered, participantMap),
  };

  if (tabularDatasetCache.size >= MAX_TABULAR_CACHE_ENTRIES) {
    const oldestKey = tabularDatasetCache.keys().next().value;
    if (oldestKey !== undefined) {
      tabularDatasetCache.delete(oldestKey);
    }
  }
  tabularDatasetCache.set(key, dataset);

  return dataset;
}
