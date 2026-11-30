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
import { patchState, signalStore, withFeature, withMethods, withState } from '@ngrx/signals';
import {
  DEFAULT_SHORTCUTS,
  ShortcutAction,
  ShortcutConfig,
  ShortcutsState,
} from '@shared/utils/shortcut.util';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

/**
 * Storage key used to cache user storage state in `sessionStorage`.
 */
const KEY = 'user-storage';

/**
 * State slice specific to user storage beyond shared {@link StylingState}.
 */
type UserSpecificState = {
  language: string;
  shortcuts: ShortcutsState;
};

/**
 * Persisted user storage state combining styling, language, and shortcut preferences.
 */
export type UserStorageState = StylingState & UserSpecificState;

/**
 * Default state slice specific to user storage.
 */
const specificInitialState: UserSpecificState = {
  language: 'en',
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

/**
 * Root signal store managing persistent user preferences synchronized per authenticated session.
 */
export const UserStorageStore = signalStore(
  { providedIn: 'root' },

  withStyling(),

  withState<UserSpecificState>(specificInitialState),

  withMethods((store) => ({
    /**
     * Updates the keybinding configuration for a single shortcut action.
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
     * Restores all keyboard shortcuts to {@link DEFAULT_SHORTCUTS}.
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
      load: () => sessionService.getStorage<UserStorageState>(),
      save: (state) => sessionService.setStorage(state).subscribe(),
    });
  }),

  withSetters(specificInitialState),
);
