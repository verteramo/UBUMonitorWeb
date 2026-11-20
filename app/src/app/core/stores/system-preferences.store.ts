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
import { cleanUrl } from '@core/utils/string.utils';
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
 * System preferences storage key.
 */
const KEY = 'system-preferences';

/**
 * State slice specific to system preferences beyond shared `StylingState`.
 */
type SystemSpecificState = {
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

/**
 * Complete persisted system preferences state.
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
 * Global signal store for application-wide default preferences loaded from
 * and persisted to system storage.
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
    /** Most recently used site URL, or an empty string if none is stored. */
    site: computed(() => sites()[0] ?? ''),

    /** Most recently used username, or an empty string if none is stored. */
    username: computed(() => usernames()[0] ?? ''),
  })),

  withMethods((store) => ({
    /**
     * Updates site URL history and the `rememberSite` flag.
     *
     * @param site Site URL to record at the front of the list when `rememberSite` is true.
     * @param rememberSite Whether site URLs should be remembered.
     */
    setSitePreferences(site: string, rememberSite: boolean): void {
      const sites = rememberSite ? [...new Set([cleanUrl(site), ...store.sites()])] : store.sites();

      patchState(store, { rememberSite, sites });
    },

    /**
     * Updates username history and the `rememberUsername` flag.
     *
     * @param username Username to record at the front of the list when `rememberUsername` is true.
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
