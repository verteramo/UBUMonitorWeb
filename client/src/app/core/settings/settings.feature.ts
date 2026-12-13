/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, signal } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  AppLocale,
  AppearanceState,
  Palette,
  Theme,
  ThemeCycle,
  appearanceInitialState,
} from './settings.model';
import { resolveDocumentLocale } from './settings.runtime';

/**
 * Shared NgRx SignalStore feature encapsulating UI appearance and localization state
 * (`locale`, `theme`, `palette`), derived dark-mode resolution, and pure state mutations.
 *
 * @returns SignalStore feature providing shared appearance state, computed signals, and setters.
 */
export function withAppearance() {
  const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const systemPrefersDark = signal(darkMediaQuery.matches);
  darkMediaQuery.addEventListener('change', (e) => systemPrefersDark.set(e.matches));

  return signalStoreFeature(
    withState<AppearanceState>({
      ...appearanceInitialState,
      locale: resolveDocumentLocale(),
    }),

    withComputed(({ theme }) => ({
      /** Next theme mode in the cyclic {@link ThemeCycle} sequence. */
      nextTheme: computed<Theme>(() => ThemeCycle[theme()]),

      /** Whether the resolved active color scheme is effectively dark. */
      isDarkTheme: computed<boolean>(() => {
        const current = theme();
        return current === 'dark' || (current === 'system' && systemPrefersDark());
      }),
    })),

    withMethods((store) => ({
      /** Updates the active UI locale in memory. */
      patchLocale(locale: AppLocale): void {
        patchState(store, { locale });
      },

      /** Updates the active theme mode in memory. */
      patchTheme(theme: Theme): void {
        patchState(store, { theme });
      },

      /** Updates the active color palette in memory. */
      patchPalette(palette: Palette): void {
        patchState(store, { palette });
      },
    })),
  );
}
