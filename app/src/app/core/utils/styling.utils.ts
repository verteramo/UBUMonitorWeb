/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/*********************************************************************
 * Theme and Palette
 ********************************************************************/

export type Theme = 'system' | 'light' | 'dark';

export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

export type Palette = 'dark' | 'azure' | 'cyan' | 'violet' | 'orange' | 'rose';

export type PaletteOption = {
  id: Palette;
  label: string;
  swatch: string;
};

export const PaletteOptions: readonly PaletteOption[] = [
  { id: 'dark', label: $localize`Dark`, swatch: '#21252b' },
  { id: 'azure', label: $localize`Azure`, swatch: '#0061a4' },
  { id: 'cyan', label: $localize`Cyan`, swatch: '#006874' },
  { id: 'violet', label: $localize`Violet`, swatch: '#6750a4' },
  { id: 'orange', label: $localize`Orange`, swatch: '#8b5000' },
  { id: 'rose', label: $localize`Rose`, swatch: '#984061' },
];

/*********************************************************************
 * Last activity
 ********************************************************************/

/**
 * Time units supported for configurable access-age color ranges.
 */
export type LastActivityRangeUnit = 'hours' | 'days' | 'months' | 'years';

/**
 * Single threshold rule mapping elapsed time (up to `maxValue` in `unit`) to a display color.
 */
export type LastActivityColorRange = {
  maxValue: number;
  unit: LastActivityRangeUnit;
  color: string;
};

/**
 * Configuration used to colorize course and platform access indicators by elapsed time.
 */
export type LastActivityColorConfig = {
  enabled: boolean;
  ranges: readonly LastActivityColorRange[];
  fallbackColor?: string;
  neverColor?: string;
};

/*********************************************************************
 * Theme and Palette
 ********************************************************************/

export type StylingState = {
  theme: Theme;
  palette: Palette;
  lastActivityColorConfig: LastActivityColorConfig;
};

export const stylingInitialState: StylingState = {
  theme: 'system',
  palette: 'dark',
  lastActivityColorConfig: {
    enabled: false,
    ranges: [],
  },
};
