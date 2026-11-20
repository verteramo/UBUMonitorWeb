/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';

/*********************************************************************
 * Theme and Palette
 ********************************************************************/

/** Supported color scheme modes. */
export type Theme = 'system' | 'light' | 'dark';

/** Ordered cycle transitions for toggling `Theme`. */
export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/** Available visual color palettes. */
export type Palette = 'dark' | 'azure' | 'cyan' | 'violet' | 'orange' | 'rose';

/** Metadata describing a selectable palette option in the UI. */
export type PaletteOption = {
  id: Palette;
  label: string;
  swatch: string;
};

/** Predefined palette choices available across the application. */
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

/** Time units supported for configurable access-age color ranges. */
export type LastActivityRangeUnit = 'hours' | 'days' | 'months' | 'years';

/** Single threshold rule mapping elapsed time (up to `maxValue` in `unit`) to a display color. */
export type LastActivityColorRange = {
  maxValue: number;
  unit: LastActivityRangeUnit;
  color: string;
};

/** Configuration used to colorize course and platform access indicators by elapsed time. */
export type LastActivityColorConfig = {
  enabled: boolean;
  ranges: readonly LastActivityColorRange[];
  fallbackColor?: string;
  neverColor?: string;
};

/*********************************************************************
 * Styling State & Feature
 ********************************************************************/

/** State slice holding theme, palette, and last-activity color range configuration. */
export type StylingState = {
  theme: Theme;
  palette: Palette;
  lastActivityColorConfig: LastActivityColorConfig;
};

/** Default initial state for styling configuration. */
export const stylingInitialState: StylingState = {
  theme: 'system',
  palette: 'dark',
  lastActivityColorConfig: {
    enabled: false,
    ranges: [],
  },
};

/**
 * Signal store feature providing `theme`, `palette`, and `lastActivityColorConfig`
 * state along with computed helpers and mutation methods.
 *
 * @returns A signal store feature initialized with `stylingInitialState`.
 */
export function withStyling() {
  return signalStoreFeature(
    withState<StylingState>(stylingInitialState),

    withComputed(({ theme }) => ({
      /** Next theme in the `ThemeCycle` sequence. */
      nextTheme: computed(() => ThemeCycle[theme()]),
    })),

    withMethods((store) => ({
      /**
       * Cycles `theme` to the next value defined in `ThemeCycle`.
       */
      toggleTheme(): void {
        patchState(store, { theme: store.nextTheme() });
      },

      /**
       * Sets an explicit `theme` mode.
       *
       * @param theme Target theme mode.
       */
      setTheme(theme: Theme): void {
        patchState(store, { theme });
      },

      /**
       * Updates the active color `palette`.
       *
       * @param palette Target palette identifier.
       */
      setPalette(palette: Palette): void {
        patchState(store, { palette });
      },

      /**
       * Updates the last-activity color range configuration.
       *
       * @param lastActivityColorConfig New color range configuration.
       */
      setLastActivityColorConfig(lastActivityColorConfig: LastActivityColorConfig): void {
        patchState(store, { lastActivityColorConfig });
      },
    })),
  );
}
