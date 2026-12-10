/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import { SettingsState, settingsInitialState, withSettings } from '@core/settings';
import { patchState, signalStore, withFeature, withMethods, withState } from '@ngrx/signals';
import {
  DEFAULT_SHORTCUTS,
  ShortcutAction,
  ShortcutConfig,
  ShortcutsState,
} from '@shared/utils/shortcut.util';
import { finalize } from 'rxjs';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

const KEY = 'user-settings';

type UserSpecificState = {
  shortcuts: ShortcutsState;
};

export type UserSettingsState = SettingsState & UserSpecificState;

const specificInitialState: UserSpecificState = {
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

/**
 * Root signal store managing persistent user settings synchronized per authenticated session.
 */
export const UserSettingsStore = signalStore(
  { providedIn: 'root' },

  withSettings(),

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

  withFeature((store) => {
    const sessionService = inject(SessionService);

    return withRemoteStorage({
      initialState: { ...settingsInitialState, ...specificInitialState },
      storage: sessionStorage,
      key: KEY,
      load: () => sessionService.getStorage<UserSettingsState>(),
      save: (state) =>
        sessionService
          .setStorage(state)
          .pipe(finalize(() => store.onSettingsPersisted()))
          .subscribe(),
    });
  }),

  withSetters(specificInitialState),
);
