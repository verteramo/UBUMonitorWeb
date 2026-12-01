/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed } from '@angular/core';
import { AppLocale, applyRuntimeTranslations } from '@core/services/locale.service';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';

/*********************************************************************
 * Theme, Palette and Locale
 ********************************************************************/

/**
 * Supported color scheme modes.
 */
export type Theme = 'system' | 'light' | 'dark';

/**
 * Cyclic transition map for {@link Theme}.
 */
export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/**
 * Supported visual color palettes.
 */
export type Palette = 'dark' | 'azure' | 'cyan' | 'violet' | 'orange' | 'rose';

/**
 * Selectable UI color palette option.
 */
export type PaletteOption = {
  id: Palette;
  label: string;
  swatch: string;
};

/**
 * Predefined color palette options available in the UI.
 */
export const PaletteOptions: readonly PaletteOption[] = [
  { id: 'dark', label: $localize`Dark`, swatch: '#21252b' },
  { id: 'azure', label: $localize`Azure`, swatch: '#0061a4' },
  { id: 'cyan', label: $localize`Cyan`, swatch: '#006874' },
  { id: 'violet', label: $localize`Violet`, swatch: '#6750a4' },
  { id: 'orange', label: $localize`Orange`, swatch: '#8b5000' },
  { id: 'rose', label: $localize`Rose`, swatch: '#984061' },
];

/**
 * Selectable UI language option.
 */
export type LocaleOption = {
  id: AppLocale;
  label: string;
};

/**
 * Predefined UI language options available in the selector.
 */
export const LocaleOptions: readonly LocaleOption[] = [
  { id: 'en', label: $localize`English` },
  { id: 'es', label: $localize`Spanish` },
];

/*********************************************************************
 * Last activity
 ********************************************************************/

/**
 * Time units supported for last-activity threshold ranges.
 */
export type LastActivityRangeUnit = 'hours' | 'days' | 'months' | 'years';

/**
 * Threshold rule mapping elapsed access time to a display color.
 */
export type LastActivityColorRange = {
  maxValue: number;
  unit: LastActivityRangeUnit;
  color: string;
};

/**
 * Configuration for coloring last-activity indicators by elapsed time.
 */
export type LastActivityColorConfig = {
  enabled: boolean;
  ranges: readonly LastActivityColorRange[];
  fallbackColor?: string;
  neverColor?: string;
};

/*********************************************************************
 * Styling State & Feature
 ********************************************************************/

/**
 * Store state slice holding locale, theme, palette, and last-activity color configuration.
 */
export type StylingState = {
  locale: AppLocale;
  theme: Theme;
  palette: Palette;
  lastActivityColorConfig: LastActivityColorConfig;
};

/**
 * Default initial state for styling configuration.
 */
export const stylingInitialState: StylingState = {
  locale: document.documentElement.lang === 'es' ? 'es' : 'en',
  theme: 'system',
  palette: 'dark',
  lastActivityColorConfig: {
    enabled: false,
    ranges: [],
  },
};

/**
 * Store feature providing `locale`, `theme`, `palette`, and `lastActivityColorConfig` state
 * along with computed helpers and mutation methods.
 *
 * @returns Signal store feature initialized with {@link stylingInitialState}.
 */
export function withStyling() {
  return signalStoreFeature(
    withState<StylingState>(stylingInitialState),

    withComputed(({ theme }) => ({
      /** Next theme in {@link ThemeCycle} sequence. */
      nextTheme: computed(() => ThemeCycle[theme()]),
    })),

    withMethods((store) => ({
      /**
       * Updates the persisted UI `locale` and mirrors it immediately to browser `localStorage`
       * so the root {@link App} locale synchronization effect applies the reload cleanly
       * after remote storage persistence is dispatched.
       *
       * @param locale Target UI locale identifier.
       */
      setLocale(locale: AppLocale): void {
        if (store.locale() === locale) return;

        applyRuntimeTranslations(locale);
        patchState(store, { locale });
      },

      /**
       * Cycles `theme` to the next value in {@link ThemeCycle}.
       */
      toggleTheme(): void {
        patchState(store, { theme: store.nextTheme() });
      },

      /**
       * Sets the active `theme` mode.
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
