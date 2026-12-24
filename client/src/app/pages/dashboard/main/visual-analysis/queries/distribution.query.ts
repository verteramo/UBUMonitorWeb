/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { IndexedLogEntry, MetricCategory } from '@core/models/log-entry';
import { Participant } from '@core/models/participant';
import { ParticipantCohort } from '@pages/dashboard/sidenav/participants/participants.store';
import { TimestampRange } from '@shared/utils/date.util';
import {
    kernelDensityEstimation,
    quantileSorted,
    mean as sampleMean,
    sampleStandardDeviation,
} from 'simple-statistics';
import { aggregateParticipantBucketCounts, queryParticipantMetricMatrix } from './log.query';
import { TimeGrouping, createTimeAxisView } from './time-axis';

/**
 * Descriptive statistical summary, Tukey fences, median notch, and normalized KDE curve
 * for a single cohort and category slot.
 */
export type DistributionBoxStats = {
  count: number;
  min: number;
  whiskerMin: number;
  q1: number;
  median: number;
  q3: number;
  whiskerMax: number;
  max: number;
  notchLow: number;
  notchHigh: number;
  mean: number;
  sd: number;
  kde: readonly [value: number, density: number][];
};

/**
 * Individual participant observation rendered as a jittered overlay point on distribution charts.
 */
export type DistributionPoint = {
  userId: number;
  userName: string;
  value: number;
  isOutlier: boolean;
  jitterOffset: number;
};

/**
 * Per-cohort distribution series bundling box statistics and jittered points across all categories.
 */
export type DistributionCohortSeries = {
  cohortId: string;
  cohortName: string;
  statsByCategory: readonly (DistributionBoxStats | null)[];
  pointsByCategory: readonly (readonly DistributionPoint[])[];
};

/**
 * Complete dataset passed to Boxplot and Violin chart components.
 */
export type DistributionDataset = {
  categories: string[];
  cohorts: DistributionCohortSeries[];
};

const KDE_SAMPLE_STEPS = 40;

/**
 * Formats a numeric statistic rounded to at most two decimal places.
 *
 * @param value Numeric value to format.
 * @returns String representation rounded to two decimal places.
 */
export function formatStat(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Computes the band center offset (in category index units `[-0.5, 0.5]`) and half-width
 * for a cohort within a single category slot.
 *
 * @param cohortIndex Zero-based index of the cohort.
 * @param cohortCount Total number of visible cohorts.
 * @returns Center offset and half-width in category units.
 */
export function resolveCohortBandGeometry(
  cohortIndex: number,
  cohortCount: number,
): { centerOffset: number; halfWidth: number } {
  const totalSpan = cohortCount === 1 ? 0.58 : 0.78;
  const slotWidth = totalSpan / cohortCount;
  return {
    centerOffset: -totalSpan / 2 + slotWidth * (cohortIndex + 0.5),
    halfWidth: Math.min(slotWidth * 0.42, 0.24),
  };
}

/**
 * Generates a deterministic pseudo-random jitter offset in `[-1, 1]` seeded by user and category.
 *
 * @param userId Participant identifier.
 * @param categoryIndex Zero-based category index.
 * @returns Deterministic jitter value in `[-1, 1]`.
 */
function deterministicJitter(userId: number, categoryIndex: number): number {
  const hash = Math.sin(userId * 12.9898 + categoryIndex * 78.233) * 43758.5453;
  return (hash - Math.floor(hash)) * 2 - 1;
}

/**
 * Evaluates a Gaussian kernel density estimate across `[min, max]` normalized to peak density `1`.
 *
 * @param sorted Ascending-sorted values.
 * @param min Minimum observed value.
 * @param max Maximum observed value.
 * @param iqr Interquartile range (`Q3 - Q1`).
 * @param sd Sample standard deviation.
 * @returns Array of `[value, normalizedDensity]` pairs.
 */
function computeNormalizedKde(
  sorted: readonly number[],
  min: number,
  max: number,
  iqr: number,
  sd: number,
): [number, number][] {
  if (sorted.length === 0) return [];
  if (min === max) return [[min, 1]];

  const span = max - min;
  const spread = iqr > 0 ? Math.min(sd, iqr / 1.34) : sd;
  const bandwidth =
    spread > 0 ? Math.max(0.9 * spread * Math.pow(sorted.length, -0.2), span / 30) : span / 12;

  const kdeFn = kernelDensityEstimation([...sorted], 'gaussian', bandwidth);
  const rawPoints = Array.from({ length: KDE_SAMPLE_STEPS + 1 }, (_, step): [number, number] => {
    const x = min + (span * step) / KDE_SAMPLE_STEPS;
    return [x, kdeFn(x)];
  });

  const maxDensity = Math.max(...rawPoints.map(([, d]) => d));
  return maxDensity > 0
    ? rawPoints.map(([x, d]) => [x, d / maxDensity])
    : rawPoints.map(([x]) => [x, 0]);
}

/**
 * Computes descriptive statistics, Tukey whiskers, median notch, and KDE curve for a sample.
 *
 * @param values Sample observations.
 * @returns Summary statistics object, or `null` when the sample is empty.
 */
function summarizeValues(values: readonly number[]): DistributionBoxStats | null {
  const n = values.length;
  if (n === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const q1 = quantileSorted(sorted, 0.25);
  const median = quantileSorted(sorted, 0.5);
  const q3 = quantileSorted(sorted, 0.75);
  const iqr = q3 - q1;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const whiskerMin = sorted.find((v) => v >= lowerFence) ?? min;

  let whiskerMax = max;
  for (let i = n - 1; i >= 0; i--) {
    if (sorted[i] <= upperFence) {
      whiskerMax = sorted[i];
      break;
    }
  }

  const mean = sampleMean(sorted);
  const sd = n > 1 ? sampleStandardDeviation(sorted) : 0;
  const notchOffset = (1.57 * iqr) / Math.sqrt(n);

  return {
    count: n,
    min,
    whiskerMin,
    q1,
    median,
    q3,
    whiskerMax,
    max,
    notchLow: Math.max(min, median - notchOffset),
    notchHigh: Math.min(max, median + notchOffset),
    mean,
    sd,
    kde: computeNormalizedKde(sorted, min, max, iqr, sd),
  };
}

/**
 * Builds per-cohort statistical summaries and jittered points from a user-by-category count matrix.
 *
 * @param cohorts Participant cohorts to evaluate.
 * @param categoryCount Number of categories along the distribution axis.
 * @param userCounts Map from participant ID to per-category counts.
 * @param participantMap Lookup map of participant metadata by user ID.
 * @returns Array of {@link DistributionCohortSeries}.
 */
function buildCohortSeries(
  cohorts: readonly ParticipantCohort[],
  categoryCount: number,
  userCounts: ReadonlyMap<number, number[]>,
  participantMap: ReadonlyMap<number, Participant>,
): DistributionCohortSeries[] {
  return cohorts.map((cohort) => {
    const memberIds = [...cohort.participantIds];
    const statsByCategory: (DistributionBoxStats | null)[] = [];
    const pointsByCategory: DistributionPoint[][] = [];

    for (let catIdx = 0; catIdx < categoryCount; catIdx++) {
      const entries = memberIds.map((userId) => ({
        userId,
        value: userCounts.get(userId)?.[catIdx] ?? 0,
      }));
      const stats = summarizeValues(entries.map((entry) => entry.value));

      statsByCategory.push(stats);
      pointsByCategory.push(
        entries.map(({ userId, value }) => ({
          userId,
          userName: participantMap.get(userId)?.fullName ?? `#${userId}`,
          value,
          isOutlier: stats !== null && (value < stats.whiskerMin || value > stats.whiskerMax),
          jitterOffset: deterministicJitter(userId, catIdx),
        })),
      );
    }

    return {
      cohortId: cohort.id,
      cohortName: cohort.name,
      statsByCategory,
      pointsByCategory,
    };
  });
}

/**
 * Computes per-cohort distribution statistics, KDE curves, and jittered participant points
 * grouped either by selected metrics (`'element'`) or across time buckets (`'time'`).
 *
 * @param records Log records sorted in descending chronological order.
 * @param params Query parameters including axis mode, cohorts, metrics, millisecond time range, and locale.
 * @returns Structured {@link DistributionDataset} ready for Boxplot or Violin rendering.
 */
export function queryDistributionDataset(
  records: readonly IndexedLogEntry[],
  params: {
    axis: 'element' | 'time';
    cohorts: readonly ParticipantCohort[];
    universeParticipantIds: ReadonlySet<number>;
    participantMap: ReadonlyMap<number, Participant>;
    metricCategory: MetricCategory;
    metricIds: ReadonlySet<number>;
    metricLabelMap: ReadonlyMap<number, string>;
    timestampRange: TimestampRange;
    timeGrouping: TimeGrouping;
    locale: string;
  },
): DistributionDataset {
  const {
    axis,
    cohorts,
    universeParticipantIds,
    participantMap,
    metricCategory,
    metricIds,
    metricLabelMap,
    timestampRange,
    timeGrouping,
    locale,
  } = params;

  if (cohorts.length === 0 || metricIds.size === 0) {
    return { categories: [], cohorts: [] };
  }

  if (axis === 'element') {
    const categories = Array.from(metricIds, (id) => metricLabelMap.get(id) ?? `#${id}`);
    const userCounts = queryParticipantMetricMatrix(records, {
      participantIds: universeParticipantIds,
      metricCategory,
      metricIds,
      timestampRange,
    });

    return {
      categories,
      cohorts: buildCohortSeries(cohorts, categories.length, userCounts, participantMap),
    };
  }

  const axisView = createTimeAxisView(timeGrouping, timestampRange, locale, {
    collapseAll: false,
  });
  const { bucketCount, labels } = axisView;

  if (bucketCount === 0) {
    return { categories: [], cohorts: [] };
  }

  const userCounts = aggregateParticipantBucketCounts(records, {
    participantIds: universeParticipantIds,
    metricCategory,
    metricIds,
    timestampRange,
    axisView,
  });

  return {
    categories: [...labels],
    cohorts: buildCohortSeries(cohorts, bucketCount, userCounts, participantMap),
  };
}
