/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import {
  stylingInitialState,
  StylingState,
  withStyling,
} from '@core/stores/features/styling.feature';
import { signalStore, withFeature, withState } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

/**
 * User preferences storage key.
 */
const KEY = 'user-preferences';

/**
 * State slice specific to user preferences beyond shared `StylingState`.
 */
type UserSpecificState = {
  language: string;
};

/**
 * Complete persisted user preferences state.
 */
export type UserPreferencesState = StylingState & UserSpecificState;

/**
 * Default state slice specific to user preferences.
 */
const specificInitialState: UserSpecificState = {
  language: 'en',
};

/**
 * User preferences state store, composing `withStyling` with user-specific settings
 * and persisting changes independently per authenticated user.
 */
export const UserPreferencesStore = signalStore(
  { providedIn: 'root' },

  withStyling(),

  withState<UserSpecificState>(specificInitialState),

  withFeature(() => {
    const sessionService = inject(SessionService);

    return withRemoteStorage({
      initialState: { ...stylingInitialState, ...specificInitialState },
      storage: sessionStorage,
      key: KEY,
      load: () => sessionService.getPreferences<UserPreferencesState>(),
      save: (state) => sessionService.setPreferences(state).subscribe(),
    });
  }),

  withSetters(specificInitialState),
);
