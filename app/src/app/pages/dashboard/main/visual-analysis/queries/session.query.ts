/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogRecord, MetricCategory } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { TimestampRange } from '@shared/utils/date.util';
import { buildParticipantLabels, queryBucketedTimestamps } from './log.query';
import { TimeGrouping, createTimeAxisView } from './time-axis';

/*********************************************************************
 * Types
 ********************************************************************/

/**
 * Aggregated session duration and count metrics for a single participant and time bucket.
 */
export type SessionBucketStat = {
  minutes: number;
  sessionCount: number;
  avgMinutes: number;
};

/**
 * Per-participant series of session statistics across time buckets.
 */
export type ParticipantSessionSeries = {
  userId: number;
  label: string;
  buckets: SessionBucketStat[];
};

/**
 * Dataset rendered by the Session duration and frequency chart component.
 */
export type SessionDataset = {
  categories: string[];
  series: ParticipantSessionSeries[];
  sessionTimeoutMinutes: number;
};

/**
 * Strategy used to partition user activity timestamps into discrete study sessions.
 */
export type SessionSplitMode = 'inactivity' | 'time-bucket' | 'continuous';

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Computes total session minutes, session count, and average session length
 * from ascending-sorted Unix timestamps within a single time bucket.
 *
 * @param sortedTimestampsSec Ascending-sorted Unix timestamps in seconds.
 * @param timeoutMinutes Maximum inactivity threshold in minutes before starting a new session.
 * @returns Computed {@link SessionBucketStat}.
 */
function computeBucketSessionStats(
  sortedTimestampsSec: readonly number[],
  timeoutMinutes: number,
): SessionBucketStat {
  if (sortedTimestampsSec.length === 0) {
    return { minutes: 0, sessionCount: 0, avgMinutes: 0 };
  }

  let sessionStartSec = sortedTimestampsSec[0];
  let sessionEndSec = sortedTimestampsSec[0];
  let totalMinutes = 0;
  let sessionCount = 1;

  for (let i = 1; i < sortedTimestampsSec.length; i++) {
    const tsSec = sortedTimestampsSec[i];
    if (Math.floor((tsSec - sessionStartSec) / 60) > timeoutMinutes) {
      totalMinutes += Math.floor((sessionEndSec - sessionStartSec) / 60);
      sessionStartSec = tsSec;
      sessionCount += 1;
    }
    sessionEndSec = tsSec;
  }

  totalMinutes += Math.floor((sessionEndSec - sessionStartSec) / 60);

  return {
    minutes: totalMinutes,
    sessionCount,
    avgMinutes: Math.round((totalMinutes / sessionCount) * 100) / 100,
  };
}

/*********************************************************************
 * Queries
 ********************************************************************/

/**
 * Segments matching participant activity into study sessions per time bucket.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying participants, metrics, millisecond time range, grouping, and timeout.
 * @returns Configured {@link SessionDataset}.
 */
export function querySessionDataset(
  records: readonly IndexedLogRecord[],
  params: {
    selectedParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    timestampRange: TimestampRange;
    timeGrouping: TimeGrouping;
    locale: string;
    sessionTimeoutMinutes: number;
  },
): SessionDataset {
  const {
    selectedParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    timestampRange,
    timeGrouping,
    locale,
    sessionTimeoutMinutes,
  } = params;

  const axisView = createTimeAxisView(timeGrouping, timestampRange, locale, {
    collapseAll: false,
  });
  const { bucketCount, labels } = axisView;
  const categories = [...labels];
  const participants = buildParticipantLabels(selectedParticipantIds, participantMap);

  if (bucketCount === 0 || participants.length === 0 || metricIds.size === 0) {
    return { categories, series: [], sessionTimeoutMinutes };
  }

  const timestampsByUserAndBucket = queryBucketedTimestamps(records, {
    participantIds: selectedParticipantIds,
    metricCategory,
    metricIds,
    timestampRange,
    axisView,
  });

  const series: ParticipantSessionSeries[] = participants.map((p) => ({
    userId: p.userId,
    label: p.label,
    buckets: timestampsByUserAndBucket.get(p.userId)!.map((tsList) => {
      tsList.sort((a, b) => a - b);
      return computeBucketSessionStats(tsList, sessionTimeoutMinutes);
    }),
  }));

  return { categories, series, sessionTimeoutMinutes };
}
