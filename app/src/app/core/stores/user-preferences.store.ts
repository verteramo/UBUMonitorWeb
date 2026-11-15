/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { nextTheme, Theme } from '@core/models/theme';
import { SessionService } from '@core/services/session.service';
import { patchState, signalStore, withComputed, withFeature, withMethods } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

const KEY = 'user-preferences';

/**
 * User preferences type.
 */
export type UserPreferences = {
  theme: Theme;
  language: string;
  toolbarStyle: 'icon' | 'text' | 'both';
};

const initialState: UserPreferences = {
  theme: 'system',
  language: 'en',
  toolbarStyle: 'both',
};

/**
 * User preferences state store.
 */
export const UserPreferencesStore = signalStore(
  { providedIn: 'root' },
  withFeature(() => {
    const sessionService = inject(SessionService);

    return withRemoteStorage({
      storage: sessionStorage,
      key: KEY,
      initialState,
      load: () => sessionService.getPreferences<UserPreferences>(),
      save: (state) => sessionService.setPreferences(state).subscribe(),
    });
  }),
  withComputed(({ theme }) => ({
    nextTheme: computed(() => nextTheme[theme()]),
  })),
  withMethods((store) => ({
    /**
     * Cycles to the next theme.
     */
    toggleTheme(): void {
      patchState(store, { theme: store.nextTheme() });
    },
  })),
  withSetters(initialState),
);
