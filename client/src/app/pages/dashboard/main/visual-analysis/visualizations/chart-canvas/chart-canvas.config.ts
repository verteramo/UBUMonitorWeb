/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import * as echarts from 'echarts';
import { ThemeOption } from 'ngx-echarts';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/* Public ECharts cartesian axis option type compatible with both xAxis and yAxis. */
export type CartesianAxisOption = echarts.XAXisComponentOption & echarts.YAXisComponentOption;

/* Edge placement options for chart legends and continuous visual maps. */
export type LegendPosition = 'top' | 'bottom' | 'left' | 'right';

/* Predefined color palette descriptor for chart series. */
export type ChartColorPalette = {
  id: string;
  label: string;
  colors: readonly string[];
};

/* Visual display and color configuration applied to chart canvases. */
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

/* Layout configuration used to compute symmetric ECharts grid bounds. */
export type ChartGridConfig = {
  legendPosition: LegendPosition;
  showLegend: boolean;
  showAxisTitles: boolean;
  hasTitle: boolean;
  extraLegendSpace: number;
};

/* 2D table ready for ECharts dataset (dimensions + row-wise source). */
export type EChartsTableDataset = {
  dimensions: string[];
  seriesNames: string[];
  source: (string | number)[][];
};

/* Row tuple stored in EChartsDistributionDataset.summarySource. */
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

/* Row tuple stored in EChartsDistributionDataset.samplesSource. */
export type DistributionSampleRow = [
  catIdx: number,
  category: string,
  value: number,
  userId: number,
  userName: string,
];

/* Distribution dataset directly consumable by ECharts boxplot, custom, scatter, and violin renderers. */
export type EChartsDistributionDataset = {
  categories: string[];
  summaryDimensions: string[];
  summarySource: DistributionSummaryRow[];
  sampleDimensions: string[];
  samplesSource: DistributionSampleRow[];
};

/* Row tuple stored in EChartsBivariateDataset.source. */
export type BivariateRow = [
  x: number,
  y: number,
  userId: number,
  userName: string,
  cohortName: string,
];

/* Bivariate dataset directly consumable by ECharts 2D scatter / correlation series. */
export type EChartsBivariateDataset = {
  xAxisLabel: string;
  yAxisLabel: string;
  dimensions: string[];
  source: BivariateRow[];
};

/** Global text truncation defaults applied across ECharts axes, legends, and labels. */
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
 * Maximum horizontal category count for which every label is forced (`interval: 0`).
 * Above this count, ECharts auto-spaces labels (`interval: 'auto'`) to prevent overlap.
 */
export const FORCE_ALL_HORIZONTAL_LABELS_THRESHOLD = 16;

/** Maximum pixel width (length along the rotated axis) for vertical category labels. */
export const VERTICAL_LABEL_MAX_WIDTH = 96;

/** Maximum pixel width for horizontal/vertical category labels before ellipsis truncation. */
export const CATEGORY_LABEL_MAX_WIDTH = 120;

/** Predefined chart color palettes. */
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

/** Default display options applied when initializing or resetting a chart canvas. */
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

const VERTICAL_LEGEND_SPACE = 200;

/*********************************************************************
 * Helpers & Builders
 ********************************************************************/

/**
 * Positions tooltips laterally away from the pointer (right when space permits,
 * flipping left near the right edge) and vertically clamped inside the viewport
 * so tall tooltips never occlude the hovered bar or intercept cursor movement.
 *
 * @param point Pointer `[x, y]` coordinates.
 * @param _params ECharts tooltip parameter payload.
 * @param _dom Tooltip DOM element.
 * @param _rect Target bounding rectangle.
 * @param size Tooltip content dimensions and viewport dimensions.
 * @returns Clamped `[x, y]` tooltip coordinates.
 */
function resolveSideTooltipPosition(
  point: number[],
  _params: unknown,
  _dom: HTMLElement | null,
  _rect: unknown,
  size: { contentSize: [number, number]; viewSize: [number, number] },
): [number, number] {
  const [mouseX, mouseY] = point;
  const [boxWidth, boxHeight] = size.contentSize;
  const [viewWidth, viewHeight] = size.viewSize;
  const gap = 16;

  const fitsRight = mouseX + gap + boxWidth <= viewWidth - 8;
  const x = fitsRight ? mouseX + gap : Math.max(8, mouseX - boxWidth - gap);
  const y = Math.max(8, Math.min(mouseY - boxHeight / 2, viewHeight - boxHeight - 8));

  return [x, y];
}

/**
 * Builds an ECharts {@link ThemeOption} synchronized with the active Material 3 surface
 * and outline tokens so axes, gridlines, legends, and tooltips render with proper contrast
 * and global ellipsis truncation in both light and dark modes.
 *
 * @param isDark Whether the dark theme is active.
 * @returns Configured {@link ThemeOption}.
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
      enterable: false,
      transitionDuration: 0.08,
      position: resolveSideTooltipPosition,
      backgroundColor: tooltipBg,
      borderColor: tooltipBorder,
      borderWidth: 1,
      textStyle: { color: textPrimary, fontSize: 12 },
      extraCssText:
        'pointer-events: none; max-height: 60vh; overflow-y: auto; overscroll-behavior: contain;',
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
 * generating additional distinct CSS hsl() hues via the golden angle when needed.
 *
 * @param options Active chart display options.
 * @param minColors Minimum number of distinct colors required.
 * @returns Array of CSS color strings.
 */
export function resolveChartColors(options: ChartDisplayOptions, minColors: number): string[] {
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
    colors.push(`hsl(${hue}, 66\%,${lightness}%)`);
  }

  return colors;
}

/**
 * Resolves standardized chart title configuration when non-empty.
 *
 * @param title Chart title text.
 * @returns ECharts title option object, or undefined when empty.
 */
export function resolveChartTitle(title: string): echarts.TitleComponentOption | undefined {
  return title
    ? { text: title, left: 4, top: 2, textStyle: { fontSize: 13, fontWeight: 600 } }
    : undefined;
}

/**
 * Builds a standardized category axis configuration with automatic vertical rotation,
 * adaptive label spacing when dense, and max-width ellipsis truncation.
 *
 * @param config Category axis labels, title, visibility, orientation, and optional width override.
 * @returns Configured {@link CartesianAxisOption}.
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
  const forceAllLabels =
    !isHorizontalAxis || categories.length <= FORCE_ALL_HORIZONTAL_LABELS_THRESHOLD;

  return {
    type: 'category',
    data: categories,
    name: showTitle ? title : undefined,
    nameLocation: 'middle',
    nameGap: isHorizontalAxis ? (shouldRotate ? width + 8 : 30) : width + 14,
    splitLine: { show: false },
    splitArea: { show: false },
    axisLabel: {
      interval: forceAllLabels ? 0 : 'auto',
      hideOverlap: !forceAllLabels,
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
 *
 * @param config Value axis title, title visibility, gridlines visibility, and orientation.
 * @returns Configured {@link CartesianAxisOption}.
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

/**
 * Resolves symmetric ECharts grid bounds with containLabel enabled so every
 * cartesian chart centers its plot area consistently without clipping axis titles
 * or colliding with legends.
 *
 * @param config Grid layout options including legend position, visibility, and extra padding.
 * @returns Configured ECharts grid option object.
 */
export function resolveChartGrid(config: ChartGridConfig): echarts.GridComponentOption {
  const { legendPosition, showLegend, showAxisTitles, hasTitle, extraLegendSpace } = config;
  const top = hasTitle ? 32 : 8;
  const side = 8;
  const left = showAxisTitles ? 42 : side;
  const bottom = showAxisTitles ? 26 : 8;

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
 *
 * @param position Target legend edge placement.
 * @param hasTitle Whether a top title is displayed above the plot.
 * @returns Partial ECharts legend option object.
 */
export function resolveChartLegend(
  position: LegendPosition,
  hasTitle: boolean,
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
 *
 * @param position Target visualMap edge placement.
 * @param hasTitle Whether a top title is displayed above the plot.
 * @returns Partial ECharts visualMap option object.
 */
export function resolveChartVisualMap(
  position: LegendPosition,
  hasTitle: boolean,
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

/**
 * Builds shared cartesian axes, grid, legend, and title for Boxplot and Violin charts.
 *
 * @param params Configuration options for axes, labels, scale, and display settings.
 * @returns Resolved color palette and base ECharts option object.
 */
export function buildDistributionBaseOption(params: {
  categories: string[];
  cohortNames: string[];
  isHorizontal: boolean;
  categoryAxisTitle: string;
  valueAxisTitle: string;
  maxScale: number | null;
  title: string;
  displayOptions: ChartDisplayOptions;
}): {
  colors: string[];
  baseOption: echarts.EChartsOption;
} {
  const {
    categories,
    cohortNames,
    isHorizontal,
    categoryAxisTitle,
    valueAxisTitle,
    maxScale,
    title,
    displayOptions,
  } = params;

  const colors = resolveChartColors(displayOptions, Math.max(cohortNames.length, 1));
  const showLegend = displayOptions.showLegend && cohortNames.length > 0;
  const hasTitle = Boolean(title);

  const shouldRotate = !isHorizontal && categories.length > VERTICAL_LABEL_CATEGORY_THRESHOLD;
  const labelWidth = shouldRotate ? VERTICAL_LABEL_MAX_WIDTH : 130;
  const forceAllLabels = isHorizontal || categories.length <= FORCE_ALL_HORIZONTAL_LABELS_THRESHOLD;

  const categoryAxis: CartesianAxisOption = {
    type: 'category',
    data: categories,
    name: displayOptions.showAxisTitles ? categoryAxisTitle : undefined,
    nameLocation: 'middle',
    nameGap: !isHorizontal ? (shouldRotate ? labelWidth + 8 : 30) : labelWidth + 14,
    splitLine: { show: false },
    splitArea: { show: false },
    axisLabel: {
      interval: forceAllLabels ? 0 : 'auto',
      hideOverlap: !forceAllLabels,
      margin: 10,
      ...CHART_TEXT_ELLIPSIS,
      width: labelWidth,
      ...(shouldRotate
        ? {
            rotate: 90,
            align: 'right',
            verticalAlign: 'middle',
          }
        : {}),
    },
  };

  const valueAxisBase = resolveValueAxis({
    title: valueAxisTitle,
    showTitle: displayOptions.showAxisTitles,
    showGridLines: displayOptions.showGridLines,
    isHorizontalAxis: isHorizontal,
  });

  const valueAxis =
    maxScale !== null && maxScale > 0
      ? { ...valueAxisBase, min: 0, max: maxScale }
      : { ...valueAxisBase, min: 0 };

  return {
    colors,
    baseOption: {
      animationDurationUpdate: 220,
      animationEasingUpdate: 'cubicOut',
      title: resolveChartTitle(title),
      legend: {
        show: showLegend,
        type: 'scroll',
        data: cohortNames,
        ...resolveChartLegend(displayOptions.legendPosition, hasTitle),
      },
      grid: resolveChartGrid({
        legendPosition: displayOptions.legendPosition,
        showLegend,
        showAxisTitles: displayOptions.showAxisTitles,
        hasTitle,
        extraLegendSpace: 0,
      }),
      xAxis: isHorizontal ? valueAxis : categoryAxis,
      yAxis: isHorizontal ? { ...categoryAxis, inverse: true } : valueAxis,
    },
  };
}
