// /*
//  * This file is part of UBUMonitorWeb.
//  *
//  * @author Marcelo Verteramo Pérsico
//  */

// import { TimeMetricCube, UserMetricMatrix } from './data.aggregation';

// /**
//  * Row tuple stored in `EChartsDistributionDataset.summarySource`:
//  * `[catIdx, category, count, min, q1, median, q3, max, notchLow, notchHigh, mean, sdLow, sdHigh]`
//  */
// export type DistributionSummaryRow = [
//   catIdx: number,
//   category: string,
//   count: number,
//   min: number,
//   q1: number,
//   median: number,
//   q3: number,
//   max: number,
//   notchLow: number,
//   notchHigh: number,
//   mean: number,
//   sdLow: number,
//   sdHigh: number,
// ];

// /**
//  * Row tuple stored in `EChartsDistributionDataset.samplesSource`:
//  * `[catIdx, category, value, userId, userName]`
//  */
// export type DistributionSampleRow = [
//   catIdx: number,
//   category: string,
//   value: number,
//   userId: number,
//   userName: string,
// ];

// /**
//  * Distribution dataset directly consumable by ECharts `boxplot`, `custom` (notch / ±SD),
//  * `scatter` (all-points jitter), and violin KDE renderers.
//  */
// export type EChartsDistributionDataset = {
//   categories: string[];
//   summaryDimensions: string[];
//   summarySource: DistributionSummaryRow[];
//   sampleDimensions: string[];
//   samplesSource: DistributionSampleRow[];
// };

// /** Ordered dimension names for statistical summary rows (`summarySource`). */
// export const DISTRIBUTION_SUMMARY_DIMENSIONS = [
//   'catIdx',
//   'category',
//   'count',
//   'min',
//   'q1',
//   'median',
//   'q3',
//   'max',
//   'notchLow',
//   'notchHigh',
//   'mean',
//   'sdLow',
//   'sdHigh',
// ];

// /** Ordered dimension names for individual participant sample rows (`samplesSource`). */
// export const DISTRIBUTION_SAMPLE_DIMENSIONS = ['catIdx', 'category', 'value', 'userId', 'userName'];

// const EMPTY_DISTRIBUTION_DATASET: EChartsDistributionDataset = {
//   categories: [],
//   summaryDimensions: [...DISTRIBUTION_SUMMARY_DIMENSIONS],
//   summarySource: [],
//   sampleDimensions: [...DISTRIBUTION_SAMPLE_DIMENSIONS],
//   samplesSource: [],
// };

// /**
//  * Projects a user-metric matrix into an ECharts distribution dataset containing
//  * per-metric box/violin summary statistics and individual participant samples.
//  *
//  * @param matrix Aggregated count matrix indexed by user and metric.
//  * @param userIds Participant identifiers included in the sample distribution.
//  * @param participantNameById Lookup map resolving user IDs to display names.
//  * @returns Distribution dataset with summary quartiles, confidence notches, SD bounds, and raw samples.
//  */
// export function projectMatrixToDistributionDataset(
//   matrix: UserMetricMatrix,
//   userIds: Iterable<number>,
//   participantNameById: ReadonlyMap<number, string>,
// ): EChartsDistributionDataset {
//   return buildDistributionDataset(
//     matrix.metricLabels,
//     userIds,
//     participantNameById,
//     (userId, mIdx) => matrix.countsByUser.get(userId)?.[mIdx],
//   );
// }

// /**
//  * Projects a time-metric cube into an ECharts distribution dataset aggregating
//  * participant activity across each discrete time bucket.
//  *
//  * @param cube Aggregated 3D count cube indexed by user, time bucket, and metric.
//  * @param userIds Participant identifiers included in the sample distribution.
//  * @param participantNameById Lookup map resolving user IDs to display names.
//  * @returns Distribution dataset across temporal buckets with summary statistics and raw samples.
//  */
// export function projectTimeCubeToDistributionDataset(
//   cube: TimeMetricCube,
//   userIds: Iterable<number>,
//   participantNameById: ReadonlyMap<number, string>,
// ): EChartsDistributionDataset {
//   return buildDistributionDataset(cube.bucketKeys, userIds, participantNameById, (userId, bIdx) => {
//     const bucket = cube.countsByUser.get(userId)?.[bIdx];
//     return bucket ? bucket.reduce((acc, v) => acc + v, 0) : undefined;
//   });
// }

// /**
//  * Builds summary statistics and raw sample rows across arbitrary ordered categories.
//  *
//  * @param categories Ordered category labels defining X-axis positions.
//  * @param userIds Participant identifiers sampled per category.
//  * @param participantNameById Lookup map resolving user IDs to display names.
//  * @param readValue Accessor returning the numeric observation for a `(userId, categoryIndex)` pair.
//  * @returns Complete {@link EChartsDistributionDataset} structure.
//  */
// function buildDistributionDataset(
//   categories: readonly string[],
//   userIds: Iterable<number>,
//   participantNameById: ReadonlyMap<number, string>,
//   readValue: (userId: number, slotIdx: number) => number | undefined,
// ): EChartsDistributionDataset {
//   const orderedUserIds = Array.from(userIds);
//   if (categories.length === 0 || orderedUserIds.length === 0) {
//     return EMPTY_DISTRIBUTION_DATASET;
//   }

//   const summarySource: DistributionSummaryRow[] = [];
//   const samplesSource: DistributionSampleRow[] = [];

//   categories.forEach((category, catIdx) => {
//     const values: number[] = [];

//     for (const userId of orderedUserIds) {
//       const val = readValue(userId, catIdx);
//       if (val !== undefined) {
//         values.push(val);
//         samplesSource.push([
//           catIdx,
//           category,
//           val,
//           userId,
//           participantNameById.get(userId) ?? String(userId),
//         ]);
//       }
//     }

//     const summaryRow = computeSummaryRow(catIdx, category, values);
//     if (summaryRow) {
//       summarySource.push(summaryRow);
//     }
//   });

//   return {
//     categories: [...categories],
//     summaryDimensions: [...DISTRIBUTION_SUMMARY_DIMENSIONS],
//     summarySource,
//     sampleDimensions: [...DISTRIBUTION_SAMPLE_DIMENSIONS],
//     samplesSource,
//   };
// }

// /**
//  * Computes a linear-interpolated empirical quantile $p \in [0, 1]$ from a pre-sorted ascending array.
//  *
//  * @param sorted Numerically sorted array in ascending order.
//  * @param p Target quantile probability between `0` and `1`.
//  * @returns Interpolated quantile value, or `0` if input is empty.
//  */
// function quantile(sorted: readonly number[], p: number): number {
//   const n = sorted.length;
//   if (n <= 1) {
//     return sorted[0] ?? 0;
//   }

//   const pos = (n - 1) * p;
//   const base = Math.floor(pos);
//   const lower = sorted[base];
//   const upper = sorted[base + 1] ?? lower;

//   return lower + (pos - base) * (upper - lower);
// }

// /**
//  * Computes Tukey five-number summary (with $1.5 \times \text{IQR}$ whisker fences),
//  * McGill median confidence notches, arithmetic mean, and population standard deviation bounds.
//  *
//  * @param catIdx Zero-based category index.
//  * @param category Display label for the category.
//  * @param values Unsorted numeric observations for the category.
//  * @returns Tuple matching {@link DISTRIBUTION_SUMMARY_DIMENSIONS}, or `null` when `values` is empty.
//  */
// function computeSummaryRow(
//   catIdx: number,
//   category: string,
//   values: readonly number[],
// ): DistributionSummaryRow | null {
//   const count = values.length;
//   if (count === 0) {
//     return null;
//   }

//   const sorted = [...values].sort((a, b) => a - b);
//   const q1 = quantile(sorted, 0.25);
//   const median = quantile(sorted, 0.5);
//   const q3 = quantile(sorted, 0.75);
//   const iqr = q3 - q1;
//   const lowerFence = q1 - 1.5 * iqr;
//   const upperFence = q3 + 1.5 * iqr;

//   let min = q1;
//   let max = q3;
//   let foundInlier = false;
//   let sum = 0;

//   for (const val of sorted) {
//     sum += val;
//     if (val >= lowerFence && val <= upperFence) {
//       if (!foundInlier) {
//         min = val;
//         foundInlier = true;
//       }
//       max = val;
//     }
//   }

//   const mean = sum / count;
//   let sqDiffSum = 0;
//   for (const val of sorted) {
//     const diff = val - mean;
//     sqDiffSum += diff * diff;
//   }
//   const stdDev = Math.sqrt(sqDiffSum / count);

//   const notchHalfWidth = (1.57 * iqr) / Math.sqrt(count);
//   const notchLow = Math.max(min, median - notchHalfWidth);
//   const notchHigh = Math.min(max, median + notchHalfWidth);

//   return [
//     catIdx,
//     category,
//     count,
//     min,
//     q1,
//     median,
//     q3,
//     max,
//     notchLow,
//     notchHigh,
//     mean,
//     mean - stdDev,
//     mean + stdDev,
//   ];
// }
