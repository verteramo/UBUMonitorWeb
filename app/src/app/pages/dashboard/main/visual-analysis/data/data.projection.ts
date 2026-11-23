/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { formatDate } from '@angular/common';
import { LogRecord } from '@core/models/log-record';
import { extractLogUserId } from '@core/utils/log-attributes.util';
import { TimeMetricCube, UserCohort, UserMetricMatrix } from './data.aggregation';
import {
  BivariatePoint,
  BivariateSeries,
  BivariateSeriesDataset,
  CategoricalSeriesDataset,
  DistributionSeries,
  DistributionSeriesDataset,
  DistributionSummary,
  ScalarSeries,
  TabularColumn,
  TabularDataset,
  TemporalSeriesDataset,
} from './data.types';

/*******************************************************************************
 * 1. Tabular Projections (Localized Log Records Table)
 ******************************************************************************/

/**
 * Display-ready row representation of a single Moodle log entry.
 */
export type LogTableRow = {
  id: string;
  date: string;
  participant: string;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
};

/**
 * Localized column definitions for the raw log records table.
 */
export const LOG_TABLE_COLUMNS: TabularColumn[] = [
  { key: 'date', label: $localize`Date`, minWidth: 145 },
  { key: 'participant', label: $localize`Participant`, minWidth: 135 },
  { key: 'component', label: $localize`Component`, minWidth: 115 },
  { key: 'event', label: $localize`Event`, width: 260, minWidth: 140 },
  { key: 'origin', label: $localize`Origin`, minWidth: 85 },
  { key: 'ipAddress', label: $localize`IP Address`, minWidth: 115 },
];

/**
 * Projects filtered raw log records into a localized {@link TabularDataset} of {@link LogTableRow}.
 *
 * @param logs Filtered log entries to format.
 * @param participantNameById Lookup resolving each `userId` to its full display name.
 * @param locale Active Angular locale identifier used for timestamp formatting.
 * @returns Complete tabular dataset containing column schema and formatted rows.
 */
export function projectLogsToTabularDataset(
  logs: readonly LogRecord[],
  participantNameById: ReadonlyMap<number, string>,
  locale: string,
): TabularDataset<LogTableRow> {
  const rows: LogTableRow[] = logs.map((log, index) => {
    const userId = extractLogUserId(log);

    return {
      id: `${log.timestamp}-${index}`,
      date: formatDate(log.timestamp * 1000, 'yyyy/MM/dd, HH:mm:ss', locale),
      participant: userId !== null ? (participantNameById.get(userId) ?? String(userId)) : '-',
      component: log.component,
      event: log.event,
      origin: log.origin,
      ipAddress: log.ipAddress,
    };
  });

  return {
    columns: [...LOG_TABLE_COLUMNS],
    rows,
  };
}

/*******************************************************************************
 * 2. Categorical Projections (User Series, Cohort Totals, Heatmaps, Radar)
 ******************************************************************************/

/**
 * Projects a {@link UserMetricMatrix} into one scalar series per participant.
 *
 * Directly feeds stacked/grouped user bar charts as well as 2D heatmaps
 * (`metrics × participants`).
 *
 * @param matrix Pre-aggregated `Users × Metrics` matrix.
 * @param targetUserIds Ordered participant IDs to include as series.
 * @param participantNameById Lookup resolving each `userId` to its display label.
 * @returns Categorical dataset with metrics on `categories` and one series per user.
 */
export function projectMatrixToUserCategoricalSeries(
  matrix: UserMetricMatrix,
  targetUserIds: Iterable<number>,
  participantNameById: ReadonlyMap<number, string>,
): CategoricalSeriesDataset {
  if (matrix.metricIds.length === 0) {
    return { categories: [], series: [] };
  }

  const series: ScalarSeries[] = [];
  for (const userId of targetUserIds) {
    const row = matrix.countsByUser.get(userId);
    if (!row) {
      continue;
    }

    series.push({
      id: userId,
      name: participantNameById.get(userId) ?? String(userId),
      data: [...row],
    });
  }

  if (series.length === 0) {
    return { categories: [], series: [] };
  }

  return {
    categories: [...matrix.metricLabels],
    series,
  };
}

/**
 * Projects a {@link UserMetricMatrix} into summed totals per {@link UserCohort}.
 *
 * Equivalent to UBUMonitor Desktop `TotalBar` (e.g., Selected users vs. Filtered users
 * vs. Moodle Groups), operating in $O(C \cdot U \cdot M)$ without re-scanning raw logs.
 *
 * @param matrix Pre-aggregated `Users × Metrics` matrix.
 * @param cohorts Ordered cohort definitions to aggregate and compare.
 * @returns Categorical dataset with metrics on `categories` and one summed series per cohort.
 */
export function projectMatrixToCohortCategoricalSeries(
  matrix: UserMetricMatrix,
  cohorts: readonly UserCohort[],
): CategoricalSeriesDataset {
  const metricCount = matrix.metricIds.length;
  if (metricCount === 0 || cohorts.length === 0) {
    return { categories: [], series: [] };
  }

  const series: ScalarSeries[] = cohorts.map((cohort) => {
    const totals = new Array<number>(metricCount).fill(0);
    for (const userId of cohort.userIds) {
      const row = matrix.countsByUser.get(userId);
      if (!row) {
        continue;
      }
      for (let i = 0; i < metricCount; i++) {
        totals[i] += row[i];
      }
    }

    return {
      id: cohort.id,
      name: cohort.name,
      data: totals,
    };
  });

  return {
    categories: [...matrix.metricLabels],
    series,
  };
}

/*******************************************************************************
 * 3. Distribution Projections (Boxplots & Violins — Element-wise & Temporal)
 ******************************************************************************/

/**
 * Projects a {@link UserMetricMatrix} into a {@link DistributionSeriesDataset}
 * comparing per-user activity distributions across cohorts for every active metric.
 *
 * Directly feeds element-wise Boxplot and Violin visualizations.
 *
 * @param matrix Pre-aggregated `Users × Metrics` matrix.
 * @param cohorts Ordered cohort definitions to compare.
 * @param includeSamples Whether to retain sorted raw observations in each summary (for KDE/Violin).
 * @returns Distribution dataset indexed by `matrix.metricLabels`.
 */
export function projectMatrixToDistributionSeries(
  matrix: UserMetricMatrix,
  cohorts: readonly UserCohort[],
  includeSamples = false,
): DistributionSeriesDataset {
  const metricCount = matrix.metricIds.length;
  if (metricCount === 0 || cohorts.length === 0) {
    return { categories: [], series: [] };
  }

  const series: DistributionSeries[] = cohorts.map((cohort) => {
    const cohortUserIds = Array.from(cohort.userIds);
    const distributions: (DistributionSummary | null)[] = [];

    for (let metricIdx = 0; metricIdx < metricCount; metricIdx++) {
      const samples: number[] = [];
      for (const userId of cohortUserIds) {
        const row = matrix.countsByUser.get(userId);
        if (row) {
          samples.push(row[metricIdx]);
        }
      }
      distributions.push(summarizeSamples(samples, includeSamples));
    }

    return {
      id: cohort.id,
      name: cohort.name,
      distributions,
    };
  });

  return {
    categories: [...matrix.metricLabels],
    series,
  };
}

/**
 * Projects a {@link TimeMetricCube} into a {@link DistributionSeriesDataset}
 * capturing per-user total activity distributions across chronological buckets.
 *
 * Directly feeds time-bucketed Boxplot and Violin visualizations (`Boxplot Tiempo` / `Violín Tiempo`).
 *
 * @param cube Pre-aggregated `Users × TimeBuckets × Metrics` cube.
 * @param cohorts Ordered cohort definitions to compare.
 * @param includeSamples Whether to retain sorted raw observations in each summary (for KDE/Violin).
 * @returns Distribution dataset indexed by `cube.bucketKeys`.
 */
export function projectTimeCubeToDistributionSeries(
  cube: TimeMetricCube,
  cohorts: readonly UserCohort[],
  includeSamples = false,
): DistributionSeriesDataset {
  const bucketCount = cube.bucketKeys.length;
  if (bucketCount === 0 || cohorts.length === 0) {
    return { categories: [], series: [] };
  }

  const series: DistributionSeries[] = cohorts.map((cohort) => {
    const cohortUserIds = Array.from(cohort.userIds);
    const distributions: (DistributionSummary | null)[] = [];

    for (let bIdx = 0; bIdx < bucketCount; bIdx++) {
      const samples: number[] = [];
      for (const userId of cohortUserIds) {
        const userBuckets = cube.countsByUser.get(userId);
        if (!userBuckets) {
          continue;
        }
        let userBucketTotal = 0;
        for (const count of userBuckets[bIdx]) {
          userBucketTotal += count;
        }
        samples.push(userBucketTotal);
      }
      distributions.push(summarizeSamples(samples, includeSamples));
    }

    return {
      id: cohort.id,
      name: cohort.name,
      distributions,
    };
  });

  return {
    categories: [...cube.bucketKeys],
    series,
  };
}

/*******************************************************************************
 * 4. Temporal Projections (Trends, Cumulative & Relative Series)
 ******************************************************************************/

/**
 * Options controlling transformations applied during temporal series projection.
 */
export type TemporalProjectionOptions = {
  /** When `true`, transforms each bucket value into its running cumulative sum. */
  cumulative?: boolean;
  /** When `true`, normalizes values to percentages (`0..100`) relative to the series total. */
  relative?: boolean;
};

/**
 * Projects a {@link TimeMetricCube} into chronological activity series per cohort.
 *
 * Supports raw per-bucket counts, cumulative totals (`Acumulados`), and percentage-normalized
 * curves (`Acum. Relativos`).
 *
 * @param cube Pre-aggregated `Users × TimeBuckets × Metrics` cube.
 * @param cohorts Ordered cohort definitions to compare over time.
 * @param options Optional cumulative and relative normalization flags.
 * @returns Temporal dataset indexed by `cube.bucketKeys`.
 */
export function projectTimeCubeToTemporalSeries(
  cube: TimeMetricCube,
  cohorts: readonly UserCohort[],
  options: TemporalProjectionOptions = {},
): TemporalSeriesDataset {
  const bucketCount = cube.bucketKeys.length;
  if (bucketCount === 0 || cohorts.length === 0) {
    return { timestamps: [], series: [] };
  }

  const series: ScalarSeries[] = cohorts.map((cohort) => {
    const raw = new Array<number>(bucketCount).fill(0);

    for (const userId of cohort.userIds) {
      const userBuckets = cube.countsByUser.get(userId);
      if (!userBuckets) {
        continue;
      }
      for (let bIdx = 0; bIdx < bucketCount; bIdx++) {
        for (const count of userBuckets[bIdx]) {
          raw[bIdx] += count;
        }
      }
    }

    let data = raw;
    if (options.cumulative) {
      let running = 0;
      data = raw.map((val) => {
        running += val;
        return running;
      });
    }

    if (options.relative) {
      const total = options.cumulative
        ? (data[data.length - 1] ?? 0)
        : raw.reduce((acc, val) => acc + val, 0);
      data = total > 0 ? data.map((val) => Number(((val / total) * 100).toFixed(2))) : data;
    }

    return {
      id: cohort.id,
      name: cohort.name,
      data,
    };
  });

  return {
    timestamps: [...cube.bucketKeys],
    series,
  };
}

/*******************************************************************************
 * 5. Bivariate Projections (2D Correlation & User Dispersion)
 ******************************************************************************/

/**
 * Projects two selected metric columns from a {@link UserMetricMatrix} into 2D `(x, y)`
 * coordinate pairs grouped by {@link UserCohort}.
 *
 * @param matrix Pre-aggregated `Users × Metrics` matrix.
 * @param xMetricIndex Column index in `matrix.metricIds` mapped to the X axis.
 * @param yMetricIndex Column index in `matrix.metricIds` mapped to the Y axis.
 * @param cohorts Ordered cohort definitions defining series groupings.
 * @param participantNameById Lookup resolving each `userId` to its point label.
 * @returns Bivariate dataset ready for scatter/dispersion visualizations.
 */
export function projectMatrixToBivariateSeries(
  matrix: UserMetricMatrix,
  xMetricIndex: number,
  yMetricIndex: number,
  cohorts: readonly UserCohort[],
  participantNameById: ReadonlyMap<number, string>,
): BivariateSeriesDataset {
  const xAxisLabel = matrix.metricLabels[xMetricIndex] ?? '';
  const yAxisLabel = matrix.metricLabels[yMetricIndex] ?? '';

  const series: BivariateSeries[] = cohorts.map((cohort) => {
    const points: BivariatePoint[] = [];
    for (const userId of cohort.userIds) {
      const row = matrix.countsByUser.get(userId);
      if (!row) {
        continue;
      }

      points.push({
        id: userId,
        label: participantNameById.get(userId) ?? String(userId),
        x: row[xMetricIndex] ?? 0,
        y: row[yMetricIndex] ?? 0,
      });
    }

    return {
      id: cohort.id,
      name: cohort.name,
      points,
    };
  });

  return { xAxisLabel, yAxisLabel, series };
}

/*******************************************************************************
 * Statistical Helpers
 ******************************************************************************/

/**
 * Computes the linear-interpolated $p$-quantile ($p \in [0, 1]$) of an ascending sorted array.
 */
function quantile(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n === 0) {
    return 0;
  }
  if (n === 1) {
    return sorted[0];
  }

  const pos = (n - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sorted[base];
  const upper = Math.min(base + 1, n - 1);

  return lower + rest * (sorted[upper] - lower);
}

/**
 * Computes a {@link DistributionSummary} from raw numeric observations using Tukey's
 * $1.5 \times \text{IQR}$ fence rule, population standard deviation, and McGill–Tukey
 * median confidence notch bounds.
 *
 * @param values Unsorted numeric observations for a single category/bucket.
 * @param includeSamples When `true`, attaches the sorted observations array on `samples`.
 * @returns Computed statistical summary, or `null` when `values` is empty.
 */
export function summarizeSamples(
  values: readonly number[],
  includeSamples = false,
): DistributionSummary | null {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;

  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  const outliers: number[] = [];
  let lowerWhisker = q1;
  let upperWhisker = q3;
  let foundInlier = false;

  for (const val of sorted) {
    if (val < lowerFence || val > upperFence) {
      outliers.push(val);
    } else if (!foundInlier) {
      lowerWhisker = val;
      upperWhisker = val;
      foundInlier = true;
    } else {
      if (val < lowerWhisker) {
        lowerWhisker = val;
      }
      if (val > upperWhisker) {
        upperWhisker = val;
      }
    }
  }

  let sum = 0;
  for (const val of sorted) {
    sum += val;
  }
  const mean = sum / count;

  let sqDiffSum = 0;
  for (const val of sorted) {
    const diff = val - mean;
    sqDiffSum += diff * diff;
  }
  const stdDev = Math.sqrt(sqDiffSum / count);

  const notchHalfWidth = (1.57 * iqr) / Math.sqrt(count);
  const notchLower = Math.max(lowerWhisker, median - notchHalfWidth);
  const notchUpper = Math.min(upperWhisker, median + notchHalfWidth);

  return {
    stats: [lowerWhisker, q1, median, q3, upperWhisker],
    mean,
    stdDev,
    notchLower,
    notchUpper,
    outliers,
    count,
    ...(includeSamples ? { samples: sorted } : {}),
  };
}
