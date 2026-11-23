/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/*******************************************************************************
 * 1. Tabular Dataset (Structured Tables & CSV Exports)
 ******************************************************************************/

/**
 * Column schema descriptor for structured tabular views and exports.
 */
export type TabularColumn = {
  /** Property key matching the field name on each row object. */
  key: string;
  /** Localized column header label. */
  label: string;
  /** Optional fixed column width in pixels. */
  width?: number;
  /** Optional minimum column width in pixels. */
  minWidth?: number;
};

/**
 * Self-contained tabular dataset combining column definitions and typed row records.
 */
export type TabularDataset<TRow extends Record<string, unknown> = Record<string, unknown>> = {
  /** Ordered column descriptors defining layout and headers. */
  columns: TabularColumn[];
  /** Display-ready row records keyed by `TabularColumn.key`. */
  rows: TRow[];
};

/*******************************************************************************
 * 2. Categorical Series (Comparison, Stacked Comparison, Matrix/Heatmap, Radar)
 ******************************************************************************/

/**
 * Named numeric vector aligned 1-to-1 with a dataset's category or timestamp axis.
 */
export type ScalarSeries = {
  /** Stable unique identifier used to cross-reference domain entities (e.g., user ID or cohort key). */
  id: string | number;
  /** Localized display label rendered in legends, tooltips, and headers. */
  name: string;
  /** Numeric values ordered identically to the parent dataset's `categories` or `timestamps`. */
  data: number[];
};

/**
 * Multi-series dataset indexed by discrete categorical labels.
 *
 * Suitable for grouped/stacked bar charts, cohort comparisons, 2D heatmaps, and radar plots.
 */
export type CategoricalSeriesDataset = {
  /** Ordered category labels along the discrete axis. */
  categories: string[];
  /** One or more data series whose `data` arrays match `categories.length`. */
  series: ScalarSeries[];
};

/*******************************************************************************
 * 3. Distribution Series (Quartile/Whisker Summaries, SD, Notches & Samples)
 ******************************************************************************/

/**
 * Non-parametric and parametric statistical summary for a single sample distribution.
 */
export type DistributionSummary = {
  /** Tukey five-number summary: `[lowerWhisker, q1, median, q3, upperWhisker]`. */
  stats: [number, number, number, number, number];
  /** Arithmetic mean ($\mu$). */
  mean: number;
  /** Population standard deviation ($\sigma$). */
  stdDev: number;
  /** Lower McGill–Tukey median confidence bound ($\text{median} - 1.57 \cdot \text{IQR} / \sqrt{n}$). */
  notchLower: number;
  /** Upper McGill–Tukey median confidence bound ($\text{median} + 1.57 \cdot \text{IQR} / \sqrt{n}$). */
  notchUpper: number;
  /** Observations falling outside `[q1 - 1.5 * IQR, q3 + 1.5 * IQR]`. */
  outliers: number[];
  /** Sample size ($n$). */
  count: number;
  /** Ascending sorted raw observations, optionally retained for continuous density/KDE plots. */
  samples?: number[];
};

/**
 * Series of statistical distributions across discrete categories for a single cohort.
 */
export type DistributionSeries = {
  /** Stable unique identifier for the cohort or group. */
  id: string | number;
  /** Localized display label for the cohort or group. */
  name: string;
  /** Summaries aligned with `categories`; `null` indicates an empty sample for that category. */
  distributions: (DistributionSummary | null)[];
};

/**
 * Multi-series distribution dataset across categorical or time-bucketed axes.
 *
 * Suitable for boxplots and violin plots (both element-wise and time-bucketed).
 */
export type DistributionSeriesDataset = {
  /** Ordered category or bucket labels along the discrete axis. */
  categories: string[];
  /** Distribution series per cohort aligned with `categories`. */
  series: DistributionSeries[];
};

/*******************************************************************************
 * 4. Temporal Series (Time Trends, Cumulative & Relative Series, Sessions)
 ******************************************************************************/

/**
 * Multi-series dataset indexed along an ordered chronological axis.
 *
 * Suitable for trend lines, area charts, cumulative curves, and session timelines.
 */
export type TemporalSeriesDataset = {
  /** Chronologically sorted time bucket keys or localized date labels. */
  timestamps: string[];
  /** Numeric series whose `data` arrays match `timestamps.length`. */
  series: ScalarSeries[];
};

/*******************************************************************************
 * 5. Bivariate Series (2D Coordinate Pairs & Correlation Plots)
 ******************************************************************************/

/**
 * Single 2D observation pairing two continuous variables for a named entity.
 */
export type BivariatePoint = {
  /** Stable unique identifier used to look up full entity details when needed. */
  id: string | number;
  /** Human-readable point label (e.g., participant full name). */
  label: string;
  /** Horizontal coordinate value. */
  x: number;
  /** Vertical coordinate value. */
  y: number;
};

/**
 * Collection of 2D points belonging to a single cohort or cluster.
 */
export type BivariateSeries = {
  /** Stable unique identifier for the cohort or cluster. */
  id: string | number;
  /** Localized display label for the cohort or cluster. */
  name: string;
  /** 2D coordinate points within this series. */
  points: BivariatePoint[];
};

/**
 * Multi-series 2D dataset comparing two continuous variables across cohorts.
 *
 * Suitable for metric-vs-metric scatter plots, user dispersion, and clustering views.
 */
export type BivariateSeriesDataset = {
  /** Localized title of the variable mapped to the X axis. */
  xAxisLabel: string;
  /** Localized title of the variable mapped to the Y axis. */
  yAxisLabel: string;
  /** Cohorts or clusters of 2D observations. */
  series: BivariateSeries[];
};
