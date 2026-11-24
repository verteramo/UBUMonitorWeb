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
  BivariateRow,
  DistributionSampleRow,
  DistributionSummaryRow,
  EChartsBivariateDataset,
  EChartsDistributionDataset,
  EChartsTableDataset,
  TabularColumn,
  TabularDataset,
} from './data.types';

/*******************************************************************************
 * 1. Tabular Projection (Material Table & CSV Exports)
 ******************************************************************************/

export type LogTableRow = {
  id: string;
  date: string;
  participant: string;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
};

export const LOG_TABLE_COLUMNS: TabularColumn[] = [
  { key: 'date', label: $localize`Date`, minWidth: 145 },
  { key: 'participant', label: $localize`Participant`, minWidth: 135 },
  { key: 'component', label: $localize`Component`, minWidth: 115 },
  { key: 'event', label: $localize`Event`, width: 260, minWidth: 140 },
  { key: 'origin', label: $localize`Origin`, minWidth: 85 },
  { key: 'ipAddress', label: $localize`IP Address`, minWidth: 115 },
];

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

  return { columns: [...LOG_TABLE_COLUMNS], rows };
}

/*******************************************************************************
 * 2. ECharts 2D Table Projections (Bars, Heatmaps, Radar, Temporal Lines)
 ******************************************************************************/

const EMPTY_ECHARTS_TABLE: EChartsTableDataset = {
  dimensions: [],
  seriesNames: [],
  source: [],
};

export function projectMatrixToUserTable(
  matrix: UserMetricMatrix,
  targetUserIds: Iterable<number>,
  participantNameById: ReadonlyMap<number, string>,
): EChartsTableDataset {
  const metricCount = matrix.metricIds.length;
  if (metricCount === 0) {
    return EMPTY_ECHARTS_TABLE;
  }

  const activeUsers: { name: string; counts: number[] }[] = [];
  for (const userId of targetUserIds) {
    const counts = matrix.countsByUser.get(userId);
    if (counts) {
      activeUsers.push({ name: participantNameById.get(userId) ?? String(userId), counts });
    }
  }

  if (activeUsers.length === 0) {
    return EMPTY_ECHARTS_TABLE;
  }

  const seriesNames = activeUsers.map((u) => u.name);
  const source = matrix.metricLabels.map((label, mIdx) => [
    label,
    ...activeUsers.map((u) => u.counts[mIdx]),
  ]);

  return { dimensions: ['category', ...seriesNames], seriesNames, source };
}

export function projectMatrixToCohortTable(
  matrix: UserMetricMatrix,
  cohorts: readonly UserCohort[],
): EChartsTableDataset {
  const metricCount = matrix.metricIds.length;
  if (metricCount === 0 || cohorts.length === 0) {
    return EMPTY_ECHARTS_TABLE;
  }

  const cohortTotals = cohorts.map((cohort) => {
    const totals = new Array<number>(metricCount).fill(0);
    for (const userId of cohort.userIds) {
      const row = matrix.countsByUser.get(userId);
      if (row) {
        for (let i = 0; i < metricCount; i++) {
          totals[i] += row[i];
        }
      }
    }
    return totals;
  });

  const seriesNames = cohorts.map((c) => c.name);
  const source = matrix.metricLabels.map((label, mIdx) => [
    label,
    ...cohortTotals.map((totals) => totals[mIdx]),
  ]);

  return { dimensions: ['category', ...seriesNames], seriesNames, source };
}

export type TemporalProjectionOptions = {
  cumulative?: boolean;
  relative?: boolean;
};

export function projectTimeCubeToTable(
  cube: TimeMetricCube,
  cohorts: readonly UserCohort[],
  options: TemporalProjectionOptions = {},
): EChartsTableDataset {
  const bucketCount = cube.bucketKeys.length;
  if (bucketCount === 0 || cohorts.length === 0) {
    return EMPTY_ECHARTS_TABLE;
  }

  const cohortSeries = cohorts.map((cohort) => {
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
      data = raw.map((v) => (running += v));
    }

    if (options.relative) {
      const total = options.cumulative
        ? (data[data.length - 1] ?? 0)
        : raw.reduce((acc, v) => acc + v, 0);
      if (total > 0) {
        data = data.map((v) => Number(((v / total) * 100).toFixed(2)));
      }
    }

    return data;
  });

  const seriesNames = cohorts.map((c) => c.name);
  const source = cube.bucketKeys.map((bucket, bIdx) => [
    bucket,
    ...cohortSeries.map((series) => series[bIdx]),
  ]);

  return { dimensions: ['timestamp', ...seriesNames], seriesNames, source };
}

/*******************************************************************************
 * 3. ECharts Distribution Projections (Boxplots & Violins)
 ******************************************************************************/

export const DISTRIBUTION_SUMMARY_DIMENSIONS = [
  'catIdx',
  'category',
  'count',
  'min',
  'q1',
  'median',
  'q3',
  'max',
  'notchLow',
  'notchHigh',
  'mean',
  'sdLow',
  'sdHigh',
];

export const DISTRIBUTION_SAMPLE_DIMENSIONS = ['catIdx', 'category', 'value', 'userId', 'userName'];

const EMPTY_DISTRIBUTION_DATASET: EChartsDistributionDataset = {
  categories: [],
  summaryDimensions: [...DISTRIBUTION_SUMMARY_DIMENSIONS],
  summarySource: [],
  sampleDimensions: [...DISTRIBUTION_SAMPLE_DIMENSIONS],
  samplesSource: [],
};

export function projectMatrixToDistributionDataset(
  matrix: UserMetricMatrix,
  userIds: Iterable<number>,
  participantNameById: ReadonlyMap<number, string>,
): EChartsDistributionDataset {
  return buildDistributionDataset(
    matrix.metricLabels,
    userIds,
    participantNameById,
    (userId, mIdx) => matrix.countsByUser.get(userId)?.[mIdx],
  );
}

export function projectTimeCubeToDistributionDataset(
  cube: TimeMetricCube,
  userIds: Iterable<number>,
  participantNameById: ReadonlyMap<number, string>,
): EChartsDistributionDataset {
  return buildDistributionDataset(cube.bucketKeys, userIds, participantNameById, (userId, bIdx) => {
    const bucket = cube.countsByUser.get(userId)?.[bIdx];
    return bucket ? bucket.reduce((acc, v) => acc + v, 0) : undefined;
  });
}

function buildDistributionDataset(
  categories: readonly string[],
  userIds: Iterable<number>,
  participantNameById: ReadonlyMap<number, string>,
  readValue: (userId: number, slotIdx: number) => number | undefined,
): EChartsDistributionDataset {
  const orderedUserIds = Array.from(userIds);
  if (categories.length === 0 || orderedUserIds.length === 0) {
    return EMPTY_DISTRIBUTION_DATASET;
  }

  const summarySource: DistributionSummaryRow[] = [];
  const samplesSource: DistributionSampleRow[] = [];

  categories.forEach((category, catIdx) => {
    const values: number[] = [];

    for (const userId of orderedUserIds) {
      const val = readValue(userId, catIdx);
      if (val !== undefined) {
        values.push(val);
        samplesSource.push([
          catIdx,
          category,
          val,
          userId,
          participantNameById.get(userId) ?? String(userId),
        ]);
      }
    }

    const summaryRow = computeSummaryRow(catIdx, category, values);
    if (summaryRow) {
      summarySource.push(summaryRow);
    }
  });

  return {
    categories: [...categories],
    summaryDimensions: [...DISTRIBUTION_SUMMARY_DIMENSIONS],
    summarySource,
    sampleDimensions: [...DISTRIBUTION_SAMPLE_DIMENSIONS],
    samplesSource,
  };
}

/*******************************************************************************
 * 4. ECharts Bivariate Projection (Correlation / Dispersion Scatter)
 ******************************************************************************/

export function projectMatrixToBivariateDataset(
  matrix: UserMetricMatrix,
  xMetricIndex: number,
  yMetricIndex: number,
  cohorts: readonly UserCohort[],
  participantNameById: ReadonlyMap<number, string>,
): EChartsBivariateDataset {
  const xAxisLabel = matrix.metricLabels[xMetricIndex] ?? '';
  const yAxisLabel = matrix.metricLabels[yMetricIndex] ?? '';
  const source: BivariateRow[] = [];

  for (const cohort of cohorts) {
    for (const userId of cohort.userIds) {
      const row = matrix.countsByUser.get(userId);
      if (row) {
        source.push([
          row[xMetricIndex] ?? 0,
          row[yMetricIndex] ?? 0,
          userId,
          participantNameById.get(userId) ?? String(userId),
          cohort.name,
        ]);
      }
    }
  }

  return {
    xAxisLabel,
    yAxisLabel,
    dimensions: ['x', 'y', 'userId', 'userName', 'cohort'],
    source,
  };
}

/*******************************************************************************
 * Statistical Helpers
 ******************************************************************************/

function quantile(sorted: readonly number[], p: number): number {
  const n = sorted.length;
  if (n <= 1) {
    return sorted[0] ?? 0;
  }

  const pos = (n - 1) * p;
  const base = Math.floor(pos);
  const lower = sorted[base];
  const upper = sorted[base + 1] ?? lower;

  return lower + (pos - base) * (upper - lower);
}

function computeSummaryRow(
  catIdx: number,
  category: string,
  values: readonly number[],
): DistributionSummaryRow | null {
  const count = values.length;
  if (count === 0) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  let min = q1;
  let max = q3;
  let foundInlier = false;
  let sum = 0;

  for (const val of sorted) {
    sum += val;
    if (val >= lowerFence && val <= upperFence) {
      if (!foundInlier) {
        min = val;
        foundInlier = true;
      }
      max = val;
    }
  }

  const mean = sum / count;
  let sqDiffSum = 0;
  for (const val of sorted) {
    const diff = val - mean;
    sqDiffSum += diff * diff;
  }
  const stdDev = Math.sqrt(sqDiffSum / count);

  const notchHalfWidth = (1.57 * iqr) / Math.sqrt(count);
  const notchLow = Math.max(min, median - notchHalfWidth);
  const notchHigh = Math.min(max, median + notchHalfWidth);

  return [
    catIdx,
    category,
    count,
    min,
    q1,
    median,
    q3,
    max,
    notchLow,
    notchHigh,
    mean,
    mean - stdDev,
    mean + stdDev,
  ];
}
