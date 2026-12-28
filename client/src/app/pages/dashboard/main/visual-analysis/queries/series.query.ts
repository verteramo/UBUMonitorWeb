/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogEntry, MetricCategory } from '@core/models/log-entry';
import { Participant } from '@core/models/participant';
import { TimestampRange } from '@shared/utils/date.util';
import {
    ParticipantLabelEntry,
    aggregateParticipantBucketCounts,
    aggregateParticipantMetricBucketCube,
    buildParticipantLabels,
    queryScatterEvents,
} from './log.query';
import { TimeGrouping, createTimeAxisView } from './time-axis';

/*********************************************************************
 * Types - Heatmap
 ********************************************************************/

/**
 * Participant row descriptor along the vertical axis of a heatmap chart.
 */
export type HeatmapParticipantRow = ParticipantLabelEntry;

/**
 * Structured 2D matrix dataset rendered by the Heatmap chart component.
 */
export type HeatmapDataset = {
  xCategories: string[];
  yParticipants: HeatmapParticipantRow[];
  cells: [number, number, number][];
  observedMax: number;
};

/*********************************************************************
 * Types - Cumulative & Relative Trajectories
 ********************************************************************/

/**
 * Single cumulative or mean-relative trajectory series plotted across time buckets.
 */
export type CumulativeSeries = {
  id: string;
  label: string;
  values: readonly number[];
  kind: 'participant' | 'filteredMean' | 'selectedMean';
};

/**
 * Dataset containing individual participant trajectories and cohort mean reference lines.
 */
export type CumulativeLineDataset = {
  categories: string[];
  participantSeries: CumulativeSeries[];
  filteredMeanSeries: CumulativeSeries | null;
  selectedMeanSeries: CumulativeSeries | null;
  maxAbsoluteValue: number;
};

/*********************************************************************
 * Types - Stacked Bar
 ********************************************************************/

/**
 * Per-participant, per-metric bar series stacked across time buckets.
 */
export type StackedUserSeries = {
  userId: number;
  userName: string;
  metricId: number;
  metricLabel: string;
  colorIndex: number;
  data: number[];
};

/**
 * Cohort-mean bar series per metric stacked alongside participant bars.
 */
export type StackedMeanSeries = {
  metricId: number;
  metricLabel: string;
  colorIndex: number;
  data: number[];
};

/**
 * Dataset containing stacked participant series and filtered-cohort mean series.
 */
export type StackedBarDataset = {
  bucketLabels: string[];
  userSeries: StackedUserSeries[];
  meanSeries: StackedMeanSeries[];
};

/*********************************************************************
 * Types - Temporal Scatter
 ********************************************************************/

/**
 * Single timestamped event item plotted on a temporal scatter timeline.
 */
export type ScatterPointItem = {
  timestampMs: number;
  categoryIndex: number;
  userName: string;
  metricName: string;
};

/**
 * Named scatter series grouping points either by metric (`'by-participant'`) or participant (`'by-element'`).
 */
export type ScatterSeriesEntry = {
  id: string;
  label: string;
  points: ScatterPointItem[];
};

/**
 * Dataset rendered by the temporal scatter timeline chart.
 */
export type ScatterDataset = {
  yCategories: string[];
  series: ScatterSeriesEntry[];
  timeRangeMs: [number, number];
};

/*********************************************************************
 * Queries
 ********************************************************************/

/**
 * Aggregates activity counts per selected participant and time bucket for heatmap rendering.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying participants, metrics, millisecond time range, and grouping.
 * @returns Configured {@link HeatmapDataset}.
 */
export function queryHeatmapDataset(
  records: readonly IndexedLogEntry[],
  params: {
    selectedParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    timestampRange: TimestampRange;
    timeGrouping: TimeGrouping;
    locale: string;
  },
): HeatmapDataset {
  const {
    selectedParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    timestampRange,
    timeGrouping,
    locale,
  } = params;

  const axisView = createTimeAxisView(timeGrouping, timestampRange, locale, {
    collapseAll: false,
  });
  const { bucketCount, labels } = axisView;
  const xCategories = [...labels];
  const yParticipants = buildParticipantLabels(selectedParticipantIds, participantMap);

  if (bucketCount === 0 || yParticipants.length === 0 || metricIds.size === 0) {
    return { xCategories, yParticipants, cells: [], observedMax: 0 };
  }

  const countsByParticipant = aggregateParticipantBucketCounts(records, {
    participantIds: selectedParticipantIds,
    metricCategory,
    metricIds,
    timestampRange,
    axisView,
  });

  let observedMax = 0;
  const cells: [number, number, number][] = [];

  yParticipants.forEach((participant, yIdx) => {
    const row = countsByParticipant.get(participant.userId)!;
    for (let xIdx = 0; xIdx < bucketCount; xIdx++) {
      const count = row[xIdx];
      if (count > observedMax) observedMax = count;
      cells.push([xIdx, yIdx, count]);
    }
  });

  return { xCategories, yParticipants, cells, observedMax };
}

/**
 * Computes running cumulative or mean-relative trajectories across time buckets.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying mode, cohorts, metrics, millisecond time range, and grouping.
 * @returns Configured {@link CumulativeLineDataset}.
 */
export function queryCumulativeLineDataset(
  records: readonly IndexedLogEntry[],
  params: {
    mode: 'absolute' | 'relative';
    selectedParticipantIds: ReadonlySet<number>;
    filteredParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    timestampRange: TimestampRange;
    timeGrouping: TimeGrouping;
    locale: string;
  },
): CumulativeLineDataset {
  const {
    mode,
    selectedParticipantIds,
    filteredParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    timestampRange,
    timeGrouping,
    locale,
  } = params;

  const axisView = createTimeAxisView(timeGrouping, timestampRange, locale, {
    collapseAll: false,
  });
  const { bucketCount, labels } = axisView;
  const categories = [...labels];

  const universeIds = new Set<number>([...filteredParticipantIds, ...selectedParticipantIds]);
  if (bucketCount === 0 || metricIds.size === 0 || universeIds.size === 0) {
    return {
      categories,
      participantSeries: [],
      filteredMeanSeries: null,
      selectedMeanSeries: null,
      maxAbsoluteValue: 0,
    };
  }

  const perUserBuckets = aggregateParticipantBucketCounts(records, {
    participantIds: universeIds,
    metricCategory,
    metricIds,
    timestampRange,
    axisView,
  });

  const computeCumulativeMean = (memberIds: ReadonlySet<number>): number[] => {
    const memberCount = memberIds.size;
    if (memberCount === 0) return new Array<number>(bucketCount).fill(0);

    let running = 0;
    return Array.from({ length: bucketCount }, (_, b) => {
      let bucketSum = 0;
      for (const id of memberIds) {
        bucketSum += perUserBuckets.get(id)?.[b] ?? 0;
      }
      running += bucketSum / memberCount;
      return Math.round(running * 100) / 100;
    });
  };

  const filteredMeanValues = computeCumulativeMean(filteredParticipantIds);
  const selectedMeanValues = computeCumulativeMean(selectedParticipantIds);

  const participantSeries: CumulativeSeries[] = Array.from(selectedParticipantIds, (userId) => {
    const counts = perUserBuckets.get(userId) ?? new Array<number>(bucketCount).fill(0);
    let running = 0;
    const values = counts.map((count, b) => {
      running += count;
      return mode === 'relative'
        ? Math.round((running - filteredMeanValues[b]) * 100) / 100
        : running;
    });

    return {
      id: `user:${userId}`,
      label: participantMap.get(userId)?.fullName ?? `#${userId}`,
      values,
      kind: 'participant',
    };
  });

  const allSeriesValues = [
    ...participantSeries.flatMap((s) => s.values.map(Math.abs)),
    ...(mode === 'absolute' ? [...filteredMeanValues, ...selectedMeanValues] : []),
  ];
  const maxAbsoluteValue = allSeriesValues.length > 0 ? Math.max(...allSeriesValues) : 0;

  return {
    categories,
    participantSeries,
    filteredMeanSeries:
      mode === 'absolute' && filteredParticipantIds.size > 0
        ? {
            id: 'mean:filtered',
            label: $localize`:@@dashboard.meanFiltered:Mean (filtered)`,
            values: filteredMeanValues,
            kind: 'filteredMean',
          }
        : null,
    selectedMeanSeries:
      mode === 'absolute' && selectedParticipantIds.size > 0
        ? {
            id: 'mean:selected',
            label: $localize`:@@dashboard.meanSelected:Mean (selected)`,
            values: selectedMeanValues,
            kind: 'selectedMean',
          }
        : null,
    maxAbsoluteValue,
  };
}

/**
 * Aggregates metric-segmented counts per participant and cohort mean across time buckets.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying participants, metrics, labels, millisecond time range, and grouping.
 * @returns Configured {@link StackedBarDataset}.
 */
export function queryStackedBarDataset(
  records: readonly IndexedLogEntry[],
  params: {
    selectedParticipantIds: ReadonlySet<number>;
    filteredParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    metricLabelMap: ReadonlyMap<number, string>;
    timestampRange: TimestampRange;
    timeGrouping: TimeGrouping;
    locale: string;
  },
): StackedBarDataset {
  const {
    selectedParticipantIds,
    filteredParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    metricLabelMap,
    timestampRange,
    timeGrouping,
    locale,
  } = params;

  const axisView = createTimeAxisView(timeGrouping, timestampRange, locale, {
    collapseAll: true,
  });
  const { bucketCount, labels } = axisView;
  const bucketLabels = [...labels];

  if (bucketCount === 0 || metricIds.size === 0) {
    return { bucketLabels, userSeries: [], meanSeries: [] };
  }

  const unionUsers = new Set<number>([...selectedParticipantIds, ...filteredParticipantIds]);
  const userCounts = aggregateParticipantMetricBucketCube(records, {
    participantIds: unionUsers,
    metricCategory,
    metricIds,
    timestampRange,
    axisView,
  });

  const orderedMetrics = [...metricIds];
  const filteredCount = filteredParticipantIds.size;
  const meanSeries: StackedMeanSeries[] = [];

  if (filteredCount > 0) {
    orderedMetrics.forEach((metricId, mIdx) => {
      const data = Array.from({ length: bucketCount }, (_, b) => {
        let sum = 0;
        for (const userId of filteredParticipantIds) {
          sum += userCounts.get(userId)?.[mIdx]?.[b] ?? 0;
        }
        return Math.round((sum / filteredCount) * 100) / 100;
      });

      if (data.some((v) => v !== 0)) {
        meanSeries.push({
          metricId,
          metricLabel: metricLabelMap.get(metricId) ?? `#${metricId}`,
          colorIndex: mIdx,
          data,
        });
      }
    });
  }

  const userSeries: StackedUserSeries[] = [];
  for (const userId of selectedParticipantIds) {
    const perMetric = userCounts.get(userId);
    if (!perMetric) continue;

    const userName = participantMap.get(userId)?.fullName ?? `#${userId}`;
    orderedMetrics.forEach((metricId, mIdx) => {
      const data = perMetric[mIdx];
      if (data.some((v) => v !== 0)) {
        userSeries.push({
          userId,
          userName,
          metricId,
          metricLabel: metricLabelMap.get(metricId) ?? `#${metricId}`,
          colorIndex: mIdx,
          data,
        });
      }
    });
  }

  return { bucketLabels, userSeries, meanSeries };
}

/**
 * Projects discrete log events onto a continuous millisecond timeline grouped by participant or element.
 *
 * @param records Descending-sorted course log records.
 * @param params Query parameters specifying grouping mode, participants, metrics, and millisecond time range.
 * @returns Configured {@link ScatterDataset}.
 */
export function queryScatterDataset(
  records: readonly IndexedLogEntry[],
  params: {
    mode: 'by-participant' | 'by-element';
    selectedParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    metricNameMap: ReadonlyMap<number, string>;
    timestampRange: TimestampRange;
  },
): ScatterDataset {
  const {
    mode,
    selectedParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    metricNameMap,
    timestampRange,
  } = params;

  const [startMs, endMs] = timestampRange;
  const timeRangeMs: [number, number] = [startMs, endMs];
  const participants = buildParticipantLabels(selectedParticipantIds, participantMap);
  const metrics = Array.from(metricIds, (metricId) => ({
    metricId,
    label: metricNameMap.get(metricId) ?? `#${metricId}`,
  }));

  const byParticipant = mode === 'by-participant';
  const yCategories = byParticipant
    ? participants.map((p) => p.label)
    : metrics.map((m) => m.label);

  if (participants.length === 0 || metrics.length === 0) {
    return { yCategories, series: [], timeRangeMs };
  }

  const participantLookup = new Map(
    participants.map((p, idx) => [p.userId, { idx, label: p.label }]),
  );
  const metricLookup = new Map(metrics.map((m, idx) => [m.metricId, { idx, label: m.label }]));
  const seriesBuckets = new Map<number, ScatterPointItem[]>(
    (byParticipant ? metrics.map((m) => m.metricId) : participants.map((p) => p.userId)).map(
      (id) => [id, []],
    ),
  );

  const events = queryScatterEvents(records, {
    participantIds: selectedParticipantIds,
    metricCategory,
    metricIds,
    timestampRange,
  });

  for (const { timestampMs, participantId, metricId } of events) {
    const pInfo = participantLookup.get(participantId);
    const mInfo = metricLookup.get(metricId);
    if (!pInfo || !mInfo) continue;

    seriesBuckets.get(byParticipant ? metricId : participantId)?.push({
      timestampMs,
      categoryIndex: byParticipant ? pInfo.idx : mInfo.idx,
      userName: pInfo.label,
      metricName: mInfo.label,
    });
  }

  const series: ScatterSeriesEntry[] = byParticipant
    ? metrics.map((m) => ({
        id: `metric:${m.metricId}`,
        label: m.label,
        points: seriesBuckets.get(m.metricId) ?? [],
      }))
    : participants.map((p) => ({
        id: `user:${p.userId}`,
        label: p.label,
        points: seriesBuckets.get(p.userId) ?? [],
      }));

  return { yCategories, series, timeRangeMs };
}
