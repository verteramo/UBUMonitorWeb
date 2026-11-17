/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { SystemService } from '@core/services/system.service';
import { cleanUrl } from '@core/utils/string.utils';
import { Palette, Theme, ThemeCycle } from '@core/utils/style.utils';
import { patchState, signalStore, withComputed, withFeature, withMethods } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';

/**
 * System preferences key.
 */
const KEY = 'system-preferences';

/**
 * System preferences state properties.
 */
export type SystemPreferencesState = {
  theme: Theme;
  palette: Palette;
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

/**
 * System preferences initial state.
 */
const initialState: SystemPreferencesState = {
  theme: 'system',
  palette: 'dark',
  sites: [],
  usernames: [],
  rememberSite: false,
  rememberUsername: false,
};

/**
 * System preferences state store.
 */
export const SystemPreferencesStore = signalStore(
  { providedIn: 'root' },
  withFeature(() => {
    const systemService = inject(SystemService);

    return withRemoteStorage({
      initialState,
      storage: sessionStorage,
      key: KEY,
      load: () => systemService.getPreferences<SystemPreferencesState>(),
      save: (state) => systemService.setPreferences(state).subscribe(),
    });
  }),
  withComputed(({ theme, sites, usernames }) => ({
    nextTheme: computed(() => ThemeCycle[theme()]),
    site: computed(() => sites()[0] ?? ''),
    username: computed(() => usernames()[0] ?? ''),
  })),
  withMethods((store) => ({
    /**
     * Cycles to the next theme.
     */
    toggleTheme(): void {
      patchState(store, { theme: store.nextTheme() });
    },

    /**
     * Updates the active color palette.
     */
    setPalette(palette: Palette): void {
      patchState(store, { palette });
    },

    /**
     * Updates site preferences.
     */
    setSitePreferences(site: string, rememberSite: boolean): void {
      const sites = rememberSite ? [...new Set([cleanUrl(site), ...store.sites()])] : store.sites();

      patchState(store, { rememberSite, sites });
    },

    /**
     * Updates username preferences.
     */
    setUsernamePreferences(username: string, rememberUsername: boolean): void {
      const usernames = rememberUsername
        ? [...new Set([username, ...store.usernames()])]
        : store.usernames();

      patchState(store, { rememberUsername, usernames });
    },
  })),
);
