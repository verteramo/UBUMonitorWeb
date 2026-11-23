/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { SystemService } from '@core/services/system.service';
import {
  stylingInitialState,
  StylingState,
  withStyling,
} from '@core/stores/features/styling.feature';
import { cleanUrl } from '@core/utils/string.util';
import {
  patchState,
  signalStore,
  withComputed,
  withFeature,
  withMethods,
  withState,
} from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';

/**
 * Storage key used to cache system settings state in `sessionStorage`.
 */
const KEY = 'system-settings';

/**
 * State slice specific to system settings beyond shared {@link StylingState}.
 */
type SystemSettingsSpecificState = {
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

/**
 * Complete persisted system settings state combining styling and login history preferences.
 */
export type SystemSettingsState = StylingState & SystemSettingsSpecificState;

/**
 * Default state slice specific to system settings.
 */
const specificInitialState: SystemSettingsSpecificState = {
  sites: [],
  usernames: [],
  rememberSite: false,
  rememberUsername: false,
};

/**
 * Root signal store for application-wide persistent system settings loaded from
 * and synchronized with backend settings storage.
 */
export const SystemSettingsStore = signalStore(
  { providedIn: 'root' },

  withStyling(),

  withState<SystemSettingsSpecificState>(specificInitialState),

  withFeature(() => {
    const systemService = inject(SystemService);

    return withRemoteStorage({
      initialState: { ...stylingInitialState, ...specificInitialState },
      storage: sessionStorage,
      key: KEY,
      load: () => systemService.getSettings<SystemSettingsState>(),
      save: (state) => systemService.setSettings(state).subscribe(),
    });
  }),

  withComputed(({ sites, usernames }) => ({
    /** Most recently used site URL, or empty string if none is stored. */
    site: computed(() => sites()[0] ?? ''),

    /** Most recently used username, or empty string if none is stored. */
    username: computed(() => usernames()[0] ?? ''),
  })),

  withMethods((store) => ({
    /**
     * Updates site URL history and `rememberSite` flag.
     * Prepends normalized site URL without duplicates when `rememberSite` is enabled.
     *
     * @param site Site URL to record at front of list when `rememberSite` is `true`.
     * @param rememberSite Whether site URLs should be remembered.
     */
    setSitePreferences(site: string, rememberSite: boolean): void {
      const sites = rememberSite ? [...new Set([cleanUrl(site), ...store.sites()])] : store.sites();

      patchState(store, { rememberSite, sites });
    },

    /**
     * Updates username history and `rememberUsername` flag.
     * Prepends username without duplicates when `rememberUsername` is enabled.
     *
     * @param username Username to record at front of list when `rememberUsername` is `true`.
     * @param rememberUsername Whether usernames should be remembered.
     */
    setUsernamePreferences(username: string, rememberUsername: boolean): void {
      const usernames = rememberUsername
        ? [...new Set([username, ...store.usernames()])]
        : store.usernames();

      patchState(store, { rememberUsername, usernames });
    },
  })),
);
