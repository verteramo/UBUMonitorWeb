// /*
//  * This file is part of UBUMonitorWeb.
//  *
//  * @author Marcelo Verteramo Pérsico
//  */

// import { UserCohort, UserMetricMatrix } from './data.aggregation';

// /**
//  * Row tuple stored in `EChartsBivariateDataset.source`:
//  * `[x, y, userId, userName, cohortName]`
//  */
// export type BivariateRow = [
//   x: number,
//   y: number,
//   userId: number,
//   userName: string,
//   cohortName: string,
// ];

// /**
//  * Bivariate dataset directly consumable by ECharts 2D scatter / correlation series.
//  */
// export type EChartsBivariateDataset = {
//   xAxisLabel: string;
//   yAxisLabel: string;
//   dimensions: string[];
//   source: BivariateRow[];
// };

// /**
//  * Projects two selected metric columns from a user-metric matrix into an ECharts
//  * bivariate dataset for scatter and correlation plots, grouped by cohort.
//  *
//  * @param matrix Aggregated count matrix indexed by user and metric.
//  * @param xMetricIndex Column index in `matrix` mapped to the horizontal axis.
//  * @param yMetricIndex Column index in `matrix` mapped to the vertical axis.
//  * @param cohorts Ordered list of user cohorts used to tag and group scatter points.
//  * @param participantNameById Lookup map resolving user IDs to display names.
//  * @returns ECharts bivariate dataset with axis labels and `(x, y, userId, userName, cohort)` tuples.
//  */
// export function projectMatrixToBivariateDataset(
//   matrix: UserMetricMatrix,
//   xMetricIndex: number,
//   yMetricIndex: number,
//   cohorts: readonly UserCohort[],
//   participantNameById: ReadonlyMap<number, string>,
// ): EChartsBivariateDataset {
//   const xAxisLabel = matrix.metricLabels[xMetricIndex] ?? '';
//   const yAxisLabel = matrix.metricLabels[yMetricIndex] ?? '';
//   const source: BivariateRow[] = [];

//   for (const cohort of cohorts) {
//     for (const userId of cohort.userIds) {
//       const row = matrix.countsByUser.get(userId);
//       if (row) {
//         source.push([
//           row[xMetricIndex] ?? 0,
//           row[yMetricIndex] ?? 0,
//           userId,
//           participantNameById.get(userId) ?? String(userId),
//           cohort.name,
//         ]);
//       }
//     }
//   }

//   return {
//     xAxisLabel,
//     yAxisLabel,
//     dimensions: ['x', 'y', 'userId', 'userName', 'cohort'],
//     source,
//   };
// }
