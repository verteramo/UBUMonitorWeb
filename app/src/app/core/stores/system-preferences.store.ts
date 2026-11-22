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
 * Storage key used to cache system preferences in `sessionStorage`.
 */
const KEY = 'system-preferences';

/**
 * State slice specific to system preferences beyond shared {@link StylingState}.
 */
type SystemSpecificState = {
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

/**
 * Complete persisted system preferences state combining styling and login history settings.
 */
export type SystemPreferencesState = StylingState & SystemSpecificState;

/**
 * Default state slice specific to system preferences.
 */
const specificInitialState: SystemSpecificState = {
  sites: [],
  usernames: [],
  rememberSite: false,
  rememberUsername: false,
};

/**
 * Root signal store for application-wide default preferences loaded from
 * and synchronized with backend system storage.
 */
export const SystemPreferencesStore = signalStore(
  { providedIn: 'root' },

  withStyling(),

  withState<SystemSpecificState>(specificInitialState),

  withFeature(() => {
    const systemService = inject(SystemService);

    return withRemoteStorage({
      initialState: { ...stylingInitialState, ...specificInitialState },
      storage: sessionStorage,
      key: KEY,
      load: () => systemService.getPreferences<SystemPreferencesState>(),
      save: (state) => systemService.setPreferences(state).subscribe(),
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
