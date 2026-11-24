/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/*******************************************************************************
 * 1. Tabular Dataset (Structured Material Table & CSV Exports)
 ******************************************************************************/

export type TabularColumn = {
  key: string;
  label: string;
  width?: number;
  minWidth?: number;
};

export type TabularDataset<TRow extends Record<string, unknown> = Record<string, unknown>> = {
  columns: TabularColumn[];
  rows: TRow[];
};

/*******************************************************************************
 * 2. ECharts Native Dataset Shapes (`dataset.dimensions` + `dataset.source`)
 ******************************************************************************/

/**
 * 2D table ready for ECharts `dataset` (`dimensions` + row-wise `source`).
 *
 * Column 0 holds the category or timestamp label; columns `1..K` hold numeric
 * series values aligned with `seriesNames`.
 */
export type EChartsTableDataset = {
  dimensions: string[];
  seriesNames: string[];
  source: (string | number)[][];
};

/**
 * Row tuple stored in `EChartsDistributionDataset.summarySource`:
 * `[catIdx, category, count, min, q1, median, q3, max, notchLow, notchHigh, mean, sdLow, sdHigh]`
 */
export type DistributionSummaryRow = [
  catIdx: number,
  category: string,
  count: number,
  min: number,
  q1: number,
  median: number,
  q3: number,
  max: number,
  notchLow: number,
  notchHigh: number,
  mean: number,
  sdLow: number,
  sdHigh: number,
];

/**
 * Row tuple stored in `EChartsDistributionDataset.samplesSource`:
 * `[catIdx, category, value, userId, userName]`
 */
export type DistributionSampleRow = [
  catIdx: number,
  category: string,
  value: number,
  userId: number,
  userName: string,
];

/**
 * Distribution dataset directly consumable by ECharts `boxplot`, `custom` (notch / ±SD),
 * `scatter` (all-points jitter), and violin KDE renderers.
 */
export type EChartsDistributionDataset = {
  categories: string[];
  summaryDimensions: string[];
  summarySource: DistributionSummaryRow[];
  sampleDimensions: string[];
  samplesSource: DistributionSampleRow[];
};

/**
 * Row tuple stored in `EChartsBivariateDataset.source`:
 * `[x, y, userId, userName, cohortName]`
 */
export type BivariateRow = [
  x: number,
  y: number,
  userId: number,
  userName: string,
  cohortName: string,
];

/**
 * Bivariate dataset directly consumable by ECharts 2D scatter / correlation series.
 */
export type EChartsBivariateDataset = {
  xAxisLabel: string;
  yAxisLabel: string;
  dimensions: string[];
  source: BivariateRow[];
};
