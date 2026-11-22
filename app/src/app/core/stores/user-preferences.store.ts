/*
 * This file is part of UBUMonitorWeb.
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
import {
  DEFAULT_SHORTCUTS,
  ShortcutAction,
  ShortcutConfig,
  ShortcutsState,
} from '@core/utils/shortcut.util';
import { patchState, signalStore, withFeature, withMethods, withState } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

/**
 * Storage key used to cache user preferences in `sessionStorage`.
 */
const KEY = 'user-preferences';

/**
 * State slice specific to user preferences beyond shared {@link StylingState}.
 */
type UserSpecificState = {
  language: string;
  shortcuts: ShortcutsState;
};

/**
 * Complete persisted user preferences state combining styling, locale, and shortcut settings.
 */
export type UserPreferencesState = StylingState & UserSpecificState;

/**
 * Default state slice specific to user preferences.
 */
const specificInitialState: UserSpecificState = {
  language: 'en',
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

/**
 * Root signal store managing authenticated user preferences, composing {@link withStyling}
 * with user-specific settings and synchronizing changes per user session.
 */
export const UserPreferencesStore = signalStore(
  { providedIn: 'root' },

  withStyling(),

  withState<UserSpecificState>(specificInitialState),

  withMethods((store) => ({
    /**
     * Updates keybinding configuration for single shortcut action.
     *
     * @param action Target shortcut action identifier.
     * @param config Keybinding configuration to assign.
     */
    setShortcut(action: ShortcutAction, config: ShortcutConfig): void {
      patchState(store, {
        shortcuts: { ...store.shortcuts(), [action]: config },
      });
    },

    /**
     * Restores all keyboard shortcuts back to {@link DEFAULT_SHORTCUTS}.
     */
    resetShortcuts(): void {
      patchState(store, {
        shortcuts: { ...DEFAULT_SHORTCUTS },
      });
    },
  })),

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
