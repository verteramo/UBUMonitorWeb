/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { SettingsFacade } from '@core/settings/settings.model';
import { SettingsStore } from '@core/settings/settings.store';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { ThemeOption } from 'ngx-echarts';
import {
  CHART_COLOR_PALETTES,
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  LegendPosition,
  buildEChartsTheme,
} from './chart-canvas.config';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/** Toggleable boolean display options available in chart controls. */
export type ToggleableDisplayOptionKey =
  'showLegend' | 'showAxisTitles' | 'showDataLabels' | 'showGridLines';

/** Customizable color keys within ChartDisplayOptions. */
export type CustomColorKey = 'primaryColor' | 'secondaryColor';

/** Internal state shape for ChartCanvasStore. */
type ChartCanvasState = {
  displayOptions: ChartDisplayOptions;
};

const INITIAL_CHART_CANVAS_STATE: ChartCanvasState = {
  displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS },
};

/*********************************************************************
 * Store Definition
 ********************************************************************/

/**
 * Reactive signal store for chart display customization and theme synchronization.
 */
export const ChartCanvasStore = signalStore(
  withState<ChartCanvasState>(INITIAL_CHART_CANVAS_STATE),
  withProps(() => ({
    settings: inject<SettingsFacade>(SettingsStore),
  })),
  withComputed(({ settings }) => ({
    isDarkTheme: settings.isDarkTheme,
    activeTheme: computed<ThemeOption>(() => buildEChartsTheme(settings.isDarkTheme())),
  })),
  withMethods((store) => ({
    /**
     * Replaces the full chart display configuration with a cloned object.
     *
     * @param next Next display options configuration.
     */
    setDisplayOptions(next: ChartDisplayOptions): void {
      patchState(store, { displayOptions: { ...next } });
    },

    /**
     * Toggles a boolean display option on or off.
     *
     * @param key Display option key to toggle.
     */
    toggleOption(key: ToggleableDisplayOptionKey): void {
      const current = store.displayOptions();
      patchState(store, {
        displayOptions: { ...current, [key]: !current[key] },
      });
    },

    /**
     * Updates the legend placement in the chart display options.
     *
     * @param legendPosition Target legend position.
     */
    setLegendPosition(legendPosition: LegendPosition): void {
      patchState(store, {
        displayOptions: { ...store.displayOptions(), legendPosition },
      });
    },

    /**
     * Applies a predefined color palette and syncs primary and secondary colors.
     *
     * @param paletteId Identifier of the selected color palette.
     */
    setPalette(paletteId: string): void {
      const current = store.displayOptions();
      const preset = CHART_COLOR_PALETTES.find((p) => p.id === paletteId);
      patchState(store, {
        displayOptions: {
          ...current,
          paletteId,
          primaryColor: preset?.colors[0] ?? current.primaryColor,
          secondaryColor: preset?.colors[1] ?? current.secondaryColor,
        },
      });
    },

    /**
     * Sets a custom hex/CSS color and switches the active palette to `'custom'`.
     *
     * @param key Color property to update.
     * @param value New color value.
     */
    setCustomColor(key: CustomColorKey, value: string): void {
      patchState(store, {
        displayOptions: {
          ...store.displayOptions(),
          paletteId: 'custom',
          [key]: value,
        },
      });
    },

    /**
     * Restores chart display options back to their default values.
     */
    resetOptions(): void {
      patchState(store, {
        displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS },
      });
    },
  })),
);
