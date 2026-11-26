/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import * as echarts from 'echarts';
import { ThemeOption } from 'ngx-echarts';

/** Public ECharts cartesian axis option type compatible with both `xAxis` and `yAxis`. */
export type CartesianAxisOption = echarts.XAXisComponentOption & echarts.YAXisComponentOption;

export type LegendPosition = 'top' | 'bottom' | 'left' | 'right';

export type ChartColorPalette = {
  id: string;
  label: string;
  colors: readonly string[];
};

export type ChartDisplayOptions = {
  showLegend: boolean;
  showAxisTitles: boolean;
  showDataLabels: boolean;
  showGridLines: boolean;
  legendPosition: LegendPosition;
  paletteId: string;
  primaryColor: string;
  secondaryColor: string;
};

/**
 * Global text truncation defaults applied across ECharts axes, legends, and labels.
 */
export const CHART_TEXT_ELLIPSIS = {
  overflow: 'truncate' as const,
  ellipsis: '…',
};

/**
 * Category count above which horizontal category axis labels rotate vertically
 * so every label remains visible instead of being skipped or overlapping.
 */
export const VERTICAL_LABEL_CATEGORY_THRESHOLD = 6;

/**
 * Maximum pixel width (length along the rotated axis) for vertical category labels.
 */
export const VERTICAL_LABEL_MAX_WIDTH = 100;

/**
 * Maximum pixel width for horizontal/vertical category labels before ellipsis truncation.
 */
export const CATEGORY_LABEL_MAX_WIDTH = 120;

export const CHART_COLOR_PALETTES: readonly ChartColorPalette[] = [
  {
    id: 'ubumonitor',
    label: 'UBUMonitor Desktop',
    colors: [
      '#4a2574',
      '#8e8cd8',
      '#2b8cbe',
      '#2ca25f',
      '#e6550d',
      '#d95f02',
      '#756bb1',
      '#1b9e77',
    ],
  },
  {
    id: 'okabeito',
    label: 'Okabe-Ito',
    colors: [
      '#0072b2',
      '#e69f00',
      '#009e73',
      '#cc79a7',
      '#56b4e9',
      '#d55e00',
      '#f0e442',
      '#332288',
    ],
  },
];

export const DEFAULT_CHART_DISPLAY_OPTIONS: ChartDisplayOptions = {
  showLegend: true,
  showAxisTitles: true,
  showDataLabels: false,
  showGridLines: true,
  legendPosition: 'top',
  paletteId: CHART_COLOR_PALETTES[0].id,
  primaryColor: CHART_COLOR_PALETTES[0].colors[0],
  secondaryColor: CHART_COLOR_PALETTES[0].colors[1],
};

/**
 * Builds an ECharts {@link ThemeOption} synchronized with the active Material 3 surface
 * and outline tokens so axes, gridlines, legends, and tooltips render with proper contrast
 * and global ellipsis truncation in both light and dark modes.
 */
export function buildEChartsTheme(isDark: boolean): ThemeOption {
  const textPrimary = isDark ? '#e4e2e6' : '#1b1b1f';
  const textSecondary = isDark ? '#c5c6d0' : '#45464f';
  const axisLineColor = isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.24)';
  const splitLineColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.1)';
  const tooltipBg = isDark ? 'rgba(32, 34, 40, 0.96)' : 'rgba(255, 255, 255, 0.96)';
  const tooltipBorder = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.12)';

  return {
    backgroundColor: 'transparent',
    textStyle: { color: textPrimary },
    title: {
      textStyle: { color: textPrimary },
      subtextStyle: { color: textSecondary },
    },
    legend: {
      textStyle: {
        color: textPrimary,
        ...CHART_TEXT_ELLIPSIS,
        width: 180,
      },
      pageTextStyle: { color: textSecondary },
      pageIconColor: textPrimary,
      pageIconInactiveColor: axisLineColor,
    },
    tooltip: {
      appendToBody: true,
      confine: true,
      enterable: true,
      backgroundColor: tooltipBg,
      borderColor: tooltipBorder,
      borderWidth: 1,
      textStyle: { color: textPrimary, fontSize: 12 },
      extraCssText: 'max-height: 60vh; overflow-y: auto; overscroll-behavior: contain;',
    },
    categoryAxis: {
      axisLine: { show: true, lineStyle: { color: axisLineColor } },
      axisTick: { show: false },
      axisLabel: {
        color: textSecondary,
        ...CHART_TEXT_ELLIPSIS,
        width: CATEGORY_LABEL_MAX_WIDTH,
      },
      nameTextStyle: {
        color: textPrimary,
        fontWeight: 600,
        ...CHART_TEXT_ELLIPSIS,
      },
      splitLine: { show: false },
    },
    valueAxis: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: textSecondary,
        ...CHART_TEXT_ELLIPSIS,
      },
      nameTextStyle: {
        color: textPrimary,
        fontWeight: 600,
        ...CHART_TEXT_ELLIPSIS,
      },
      splitLine: {
        show: true,
        lineStyle: { color: splitLineColor, width: 1, type: 'solid' },
      },
    },
    visualMap: {
      textStyle: { color: textSecondary },
    },
  };
}

/**
 * Resolves the active color list from the selected preset or custom colors,
 * generating additional distinct CSS `hsl()` hues via the golden angle when needed.
 */
export function resolveChartColors(options: ChartDisplayOptions, minColors = 8): string[] {
  const preset =
    options.paletteId === 'custom'
      ? undefined
      : CHART_COLOR_PALETTES.find((p) => p.id === options.paletteId);

  const colors = preset
    ? [...preset.colors]
    : [options.primaryColor, options.secondaryColor].filter(
        (c, i, arr) => Boolean(c) && arr.indexOf(c) === i,
      );

  for (let step = 1; colors.length < minColors; step++) {
    const hue = Math.round((268 + step * 137.508) % 360);
    const lightness = step % 2 === 0 ? 46 : 58;
    colors.push(`hsl(${hue}, 66%, ${lightness}%)`);
  }

  return colors;
}

/**
 * Resolves standardized chart title configuration when non-empty.
 */
export function resolveChartTitle(title: string): echarts.TitleComponentOption | undefined {
  return title
    ? { text: title, left: 4, top: 2, textStyle: { fontSize: 13, fontWeight: 600 } }
    : undefined;
}

/**
 * Builds a standardized category axis configuration with automatic vertical rotation
 * and max-width ellipsis truncation when horizontal categories exceed the readable threshold.
 */
export function resolveCategoryAxis(config: {
  categories: string[];
  title: string;
  showTitle: boolean;
  isHorizontalAxis: boolean;
  maxLabelWidth?: number;
}): CartesianAxisOption {
  const { categories, title, showTitle, isHorizontalAxis, maxLabelWidth } = config;
  const shouldRotate = isHorizontalAxis && categories.length > VERTICAL_LABEL_CATEGORY_THRESHOLD;
  const width =
    maxLabelWidth ?? (shouldRotate ? VERTICAL_LABEL_MAX_WIDTH : CATEGORY_LABEL_MAX_WIDTH);

  return {
    type: 'category',
    data: categories,
    name: showTitle ? title : undefined,
    nameLocation: 'middle',
    nameGap: isHorizontalAxis ? (shouldRotate ? width + 16 : 32) : width + 14,
    splitLine: { show: false },
    splitArea: { show: false },
    axisLabel: {
      interval: 0,
      hideOverlap: false,
      margin: 10,
      ...CHART_TEXT_ELLIPSIS,
      width,
      ...(shouldRotate
        ? {
            rotate: 90,
            align: 'right',
            verticalAlign: 'middle',
          }
        : {}),
    },
  };
}

/**
 * Builds a standardized numeric value axis configuration.
 */
export function resolveValueAxis(config: {
  title: string;
  showTitle: boolean;
  showGridLines: boolean;
  isHorizontalAxis: boolean;
}): CartesianAxisOption {
  const { title, showTitle, showGridLines, isHorizontalAxis } = config;

  return {
    type: 'value',
    name: showTitle ? title : undefined,
    nameLocation: 'middle',
    nameGap: isHorizontalAxis ? 32 : 38,
    axisLabel: { margin: 8 },
    minInterval: 1,
    splitLine: { show: showGridLines },
  };
}

export type ChartGridConfig = {
  legendPosition: LegendPosition;
  showLegend: boolean;
  showAxisTitles: boolean;
  hasTitle?: boolean;
  extraLegendSpace?: number;
};

const VERTICAL_LEGEND_SPACE = 200;

/**
 * Resolves symmetric ECharts grid bounds with `containLabel: true` so every
 * cartesian chart centers its plot area consistently without clipping axis titles
 * or colliding with legends.
 */
export function resolveChartGrid({
  legendPosition,
  showLegend,
  showAxisTitles,
  hasTitle = false,
  extraLegendSpace = 0,
}: ChartGridConfig): echarts.GridComponentOption {
  const top = hasTitle ? 32 : 8;
  const side = 8;
  const left = showAxisTitles ? 42 : side;
  const bottom = showAxisTitles ? 40 : 8;

  if (!showLegend) {
    return { containLabel: true, left, right: side, top, bottom };
  }

  switch (legendPosition) {
    case 'bottom':
      return { containLabel: true, left, right: side, top, bottom: bottom + 36 + extraLegendSpace };
    case 'left':
      return {
        containLabel: true,
        left: left + VERTICAL_LEGEND_SPACE + extraLegendSpace,
        right: side,
        top,
        bottom,
      };
    case 'right':
      return {
        containLabel: true,
        left,
        right: VERTICAL_LEGEND_SPACE + extraLegendSpace,
        top,
        bottom,
      };
    case 'top':
    default:
      return {
        containLabel: true,
        left,
        right: side,
        top: (hasTitle ? 58 : 38) + extraLegendSpace,
        bottom,
      };
  }
}

/**
 * Resolves standard legend anchor and orientation aligned with the padded canvas bounds.
 */
export function resolveChartLegend(
  position: LegendPosition,
  hasTitle = false,
): Partial<echarts.LegendComponentOption> {
  switch (position) {
    case 'bottom':
      return { bottom: 0, left: 4, right: 4, orient: 'horizontal' };
    case 'left':
      return {
        left: 0,
        top: hasTitle ? 32 : 4,
        bottom: 4,
        orient: 'vertical',
      };
    case 'right':
      return {
        right: 0,
        top: hasTitle ? 32 : 4,
        bottom: 4,
        orient: 'vertical',
      };
    case 'top':
    default:
      return {
        top: hasTitle ? 28 : 2,
        left: 4,
        right: 4,
        orient: 'horizontal',
      };
  }
}

/**
 * Resolves standardized continuous visualMap positioning aligned with legend placement.
 */
export function resolveChartVisualMap(
  position: LegendPosition,
  hasTitle = false,
): Partial<echarts.VisualMapComponentOption> {
  const base = { itemWidth: 14, itemHeight: 140 };

  switch (position) {
    case 'bottom':
      return { ...base, orient: 'horizontal', left: 'center', bottom: 0 };
    case 'left':
      return { ...base, orient: 'vertical', left: 0, top: hasTitle ? 36 : 'middle' };
    case 'right':
      return { ...base, orient: 'vertical', right: 0, top: hasTitle ? 36 : 'middle' };
    case 'top':
    default:
      return { ...base, orient: 'horizontal', left: 'center', top: hasTitle ? 28 : 2 };
  }
}

/*******************************************************************************
 * ECharts Dataset Contracts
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
