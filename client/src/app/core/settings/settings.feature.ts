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
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  AppLocale,
  Palette,
  SettingsState,
  Theme,
  ThemeCycle,
  settingsInitialState,
} from './settings.model';
import { applyRuntimeTranslations, resolveDocumentLocale } from './settings.runtime';

/**
 * Store feature providing reactive `locale`, `theme`, and `palette` state
 * along with hot-reload styling mutations and deferred page reload after
 * remote locale persistence.
 */
export function withSettings() {
  let pendingLocaleReload = false;

  return signalStoreFeature(
    withState<SettingsState>(settingsInitialState),

    withComputed(({ theme }) => ({
      /** Next theme in {@link ThemeCycle} sequence. */
      nextTheme: computed(() => ThemeCycle[theme()]),
    })),

    withMethods((store) => ({
      /**
       * Updates the UI `locale`, persists it to `localStorage`, and schedules
       * a clean page reload once remote storage persistence completes.
       *
       * @param locale Target UI locale identifier.
       */
      setLocale(locale: AppLocale): void {
        if (store.locale() === locale) return;

        pendingLocaleReload = true;
        applyRuntimeTranslations(locale);
        patchState(store, { locale });
      },

      /**
       * Flushes any pending page reload once `withRemoteStorage` finishes
       * persisting the updated state to the backend.
       */
      onSettingsPersisted(): void {
        if (pendingLocaleReload) {
          pendingLocaleReload = false;
          window.location.reload();
        }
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
    })),

    withHooks({
      onInit(store) {
        patchState(store, { locale: resolveDocumentLocale() });
      },
    }),
  );
}
