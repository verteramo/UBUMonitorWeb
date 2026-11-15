/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { nextTheme, Theme } from '@core/models/theme';
import { SystemService } from '@core/services/system.service';
import { cleanUrl } from '@core/utils/string.utils';
import { patchState, signalStore, withComputed, withFeature, withMethods } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';

const KEY = 'system-preferences';

/**
 * System preferences type.
 */
export type SystemPreferences = {
  theme: Theme;
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

const initialState: SystemPreferences = {
  theme: 'system',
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
      storage: sessionStorage,
      key: KEY,
      initialState,
      load: () => systemService.getPreferences<SystemPreferences>(),
      save: (state) => systemService.setPreferences(state).subscribe(),
    });
  }),
  withComputed(({ theme, sites, usernames }) => ({
    nextTheme: computed(() => nextTheme[theme()]),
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
     * Updates site preferences.
     */
    updateSitePreferences(site: string, rememberSite: boolean): void {
      const sites = rememberSite ? [...new Set([cleanUrl(site), ...store.sites()])] : store.sites();

      patchState(store, { rememberSite, sites });
    },

    /**
     * Updates username preferences.
     */
    updateUsernamePreferences(username: string, rememberUsername: boolean): void {
      const usernames = rememberUsername
        ? [...new Set([username, ...store.usernames()])]
        : store.usernames();

      patchState(store, { rememberUsername, usernames });
    },
  })),
);
