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
 * Projects filtered log records into tabular rows for the data-table visualization.
 *
 * @param records Filtered log records matching the active query criteria.
 * @param participantMap Lookup map of enrolled participants keyed by user identifier.
 * @returns Array of formatted {@link LogTableRow} entries.
 */
function mapLogsToTableRows(
  records: readonly IndexedLogRecord[],
  participantMap: ReadonlyMap<number, Participant>,
): LogTableRow[] {
  return records.map((record) => {
    const userId = record.attributes.userId;
    const participantName =
      userId !== undefined ? (participantMap.get(userId)?.fullName ?? `#${userId}`) : '-';

    return {
      participant: participantName,
      timestamp: record.timestamp,
      component: record.component,
      event: record.event,
      origin: record.origin,
      ipAddress: record.ipAddress,
    };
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
 * @returns Memoized {@link TabularDataset} containing projected {@link LogTableRow} items.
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

  const dataset: TabularDataset = {
    rows: mapLogsToTableRows(
      queryFilteredLogs(records, {
        participantIds: selectedParticipantIds,
        metricCategory,
        metricIds,
        timestampRange,
      }),
      participantMap,
    ),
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
