/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import * as echarts from 'echarts';
import palettes from './palettes.json';

/** Available positions for placing the chart legend. */
export type LegendPosition = 'top' | 'bottom' | 'left' | 'right';

/** Definition of a predefined color palette. */
export type ChartColorPalette = {
  /** Unique identifier of the palette. */
  readonly id: string;
  /** Human-readable name displayed in the UI. */
  readonly label: string;
  /** Base colors (`colors[0]` is primary, `colors[1]` is secondary). */
  readonly colors: readonly string[];
};

/** Configurable display and styling options for charts. */
export type ChartDisplayOptions = {
  /** Whether the legend is visible. */
  showLegend: boolean;
  /** Placement of the legend around the chart area. */
  legendPosition: LegendPosition;
  /** Whether X and Y axis titles are displayed. */
  showAxisTitles: boolean;
  /** Controls data labels (`null` applies the chart's default behavior). */
  showDataLabels: boolean | null;
  /** Whether background grid lines are drawn. */
  showGridLines: boolean;
  /** Identifier of the active palette (`'custom'` for custom colors). */
  paletteId: string;
  /** Custom primary color in hexadecimal format. */
  primaryColor: string;
  /** Custom secondary color in hexadecimal format. */
  secondaryColor: string;
};

/** Catalog of predefined palettes loaded from `palettes.json`. */
export const CHART_COLOR_PALETTES = palettes satisfies readonly ChartColorPalette[];

/** Default chart display configuration. */
export const DEFAULT_CHART_DISPLAY_OPTIONS: ChartDisplayOptions = {
  showLegend: true,
  legendPosition: 'top',
  showAxisTitles: true,
  showDataLabels: null,
  showGridLines: true,
  paletteId: CHART_COLOR_PALETTES[0].id,
  primaryColor: CHART_COLOR_PALETTES[0].colors[0],
  secondaryColor: CHART_COLOR_PALETTES[0].colors[1],
};

/**
 * Generates an arbitrary number of colors from a base list.
 * Returns exact base colors if `count <= base.length`; otherwise interpolates intermediate tones.
 *
 * @param base Ordered base colors.
 * @param count Total number of colors required.
 */
export function expandColors(base: readonly string[], count: number): string[] {
  if (count <= base.length) {
    return base.slice(0, Math.max(count, 2));
  }
  return Array.from({ length: count }, (_, i) =>
    echarts.color.lerp(i / (count - 1), base as string[]),
  );
}

/**
 * Resolves the active base color list and sequential heatmap range from display options.
 *
 * @param options Current chart display options.
 * @returns Object with the base series colors and continuous heatmap range.
 */
export function resolveColorScheme(options: ChartDisplayOptions): {
  colors: string[];
  heatmapRange: [string, string, string, string];
} {
  const preset = CHART_COLOR_PALETTES.find((p) => p.id === options.paletteId);
  const colors = preset ? [...preset.colors] : [options.primaryColor, options.secondaryColor];
  const primary = colors[0] ?? options.primaryColor;

  return {
    colors,
    heatmapRange: [
      echarts.color.lift(primary, 0.75),
      echarts.color.lift(primary, 0.4),
      primary,
      echarts.color.lift(primary, -0.35),
    ],
  };
}
