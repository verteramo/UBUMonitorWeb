// /*
//  * This file is part of UBUMonitorWeb.
//  *
//  * @author Marcelo Verteramo Pérsico
//  */

// import { TimeMetricCube, UserCohort, UserMetricMatrix } from './data.aggregation';

// /**
//  * 2D table ready for ECharts `dataset` (`dimensions` + row-wise `source`).
//  *
//  * Column 0 holds the category or timestamp label; columns `1..K` hold numeric
//  * series values aligned with `seriesNames`.
//  */
// export type EChartsTableDataset = {
//   dimensions: string[];
//   seriesNames: string[];
//   source: (string | number)[][];
// };

// /**
//  * Configuration options for temporal series projections.
//  */
// export type TemporalProjectionOptions = {
//   /** Accumulates values across sequential time buckets when `true`. */
//   cumulative?: boolean;
//   /** Normalizes bucket values as percentages (`0–100`) relative to series total when `true`. */
//   relative?: boolean;
// };

// const EMPTY_ECHARTS_TABLE: EChartsTableDataset = {
//   dimensions: [],
//   seriesNames: [],
//   source: [],
// };

// /**
//  * Projects a user-metric matrix into an ECharts 2D dataset where each metric is a
//  * category row and each active participant is an individual series column.
//  *
//  * @param matrix Aggregated count matrix indexed by user and metric.
//  * @param targetUserIds Ordered collection of participant identifiers to include as series.
//  * @param participantNameById Lookup map resolving user IDs to display names.
//  * @returns ECharts dataset configured for user-level categorical charts (e.g. stacked bars, heatmaps).
//  */
// export function projectMatrixToUserTable(
//   matrix: UserMetricMatrix,
//   targetUserIds: Iterable<number>,
//   participantNameById: ReadonlyMap<number, string>,
// ): EChartsTableDataset {
//   const metricCount = matrix.metricIds.length;
//   if (metricCount === 0) {
//     return EMPTY_ECHARTS_TABLE;
//   }

//   const activeUsers: { name: string; counts: number[] }[] = [];
//   for (const userId of targetUserIds) {
//     const counts = matrix.countsByUser.get(userId);
//     if (counts) {
//       activeUsers.push({ name: participantNameById.get(userId) ?? String(userId), counts });
//     }
//   }

//   if (activeUsers.length === 0) {
//     return EMPTY_ECHARTS_TABLE;
//   }

//   const seriesNames = activeUsers.map((u) => u.name);
//   const source = matrix.metricLabels.map((label, mIdx) => [
//     label,
//     ...activeUsers.map((u) => u.counts[mIdx]),
//   ]);

//   return { dimensions: ['category', ...seriesNames], seriesNames, source };
// }

// /**
//  * Projects a user-metric matrix into an ECharts 2D dataset aggregating metric counts
//  * across defined participant cohorts.
//  *
//  * @param matrix Aggregated count matrix indexed by user and metric.
//  * @param cohorts Ordered list of user cohorts represented as series columns.
//  * @returns ECharts dataset configured for cohort-comparison charts (e.g. grouped bars, radar).
//  */
// export function projectMatrixToCohortTable(
//   matrix: UserMetricMatrix,
//   cohorts: readonly UserCohort[],
// ): EChartsTableDataset {
//   const metricCount = matrix.metricIds.length;
//   if (metricCount === 0 || cohorts.length === 0) {
//     return EMPTY_ECHARTS_TABLE;
//   }

//   const cohortTotals = cohorts.map((cohort) => {
//     const totals = new Array<number>(metricCount).fill(0);
//     for (const userId of cohort.userIds) {
//       const row = matrix.countsByUser.get(userId);
//       if (row) {
//         for (let i = 0; i < metricCount; i++) {
//           totals[i] += row[i];
//         }
//       }
//     }
//     return totals;
//   });

//   const seriesNames = cohorts.map((c) => c.name);
//   const source = matrix.metricLabels.map((label, mIdx) => [
//     label,
//     ...cohortTotals.map((totals) => totals[mIdx]),
//   ]);

//   return { dimensions: ['category', ...seriesNames], seriesNames, source };
// }

// /**
//  * Projects a multi-dimensional time cube into an ECharts 2D time-series dataset
//  * aggregated by participant cohort, supporting cumulative and percentage modes.
//  *
//  * @param cube Aggregated 3D count cube indexed by user, time bucket, and metric.
//  * @param cohorts Ordered list of user cohorts represented as series columns.
//  * @param options Optional cumulative and relative normalization flags.
//  * @returns ECharts dataset indexed by `timestamp` bucket for line and area charts.
//  */
// export function projectTimeCubeToTable(
//   cube: TimeMetricCube,
//   cohorts: readonly UserCohort[],
//   options: TemporalProjectionOptions = {},
// ): EChartsTableDataset {
//   const bucketCount = cube.bucketKeys.length;
//   if (bucketCount === 0 || cohorts.length === 0) {
//     return EMPTY_ECHARTS_TABLE;
//   }

//   const cohortSeries = cohorts.map((cohort) => {
//     const raw = new Array<number>(bucketCount).fill(0);
//     for (const userId of cohort.userIds) {
//       const userBuckets = cube.countsByUser.get(userId);
//       if (!userBuckets) {
//         continue;
//       }
//       for (let bIdx = 0; bIdx < bucketCount; bIdx++) {
//         for (const count of userBuckets[bIdx]) {
//           raw[bIdx] += count;
//         }
//       }
//     }

//     let data = raw;
//     if (options.cumulative) {
//       let running = 0;
//       data = raw.map((v) => (running += v));
//     }

//     if (options.relative) {
//       const total = options.cumulative
//         ? (data[data.length - 1] ?? 0)
//         : raw.reduce((acc, v) => acc + v, 0);
//       if (total > 0) {
//         data = data.map((v) => Number(((v / total) * 100).toFixed(2)));
//       }
//     }

//     return data;
//   });

//   const seriesNames = cohorts.map((c) => c.name);
//   const source = cube.bucketKeys.map((bucket, bIdx) => [
//     bucket,
//     ...cohortSeries.map((series) => series[bIdx]),
//   ]);

//   return { dimensions: ['timestamp', ...seriesNames], seriesNames, source };
// }
