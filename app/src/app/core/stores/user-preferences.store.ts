/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import { Palette, Theme, ThemeCycle } from '@core/utils/style.utils';
import { patchState, signalStore, withComputed, withFeature, withMethods } from '@ngrx/signals';
import { withRemoteStorage } from './features/remote-storage.feature';
import { withSetters } from './features/setters.feature';

/**
 * User preferences key.
 */
const KEY = 'user-preferences';

/**
 * User preferences state properties.
 */
export type UserPreferencesState = {
  theme: Theme;
  palette: Palette;
  language: string;
};

/**
 * User preferences initial state.
 */
const initialState: UserPreferencesState = {
  theme: 'system',
  palette: 'dark',
  language: 'en',
};

/**
 * User preferences state store.
 */
export const UserPreferencesStore = signalStore(
  { providedIn: 'root' },
  withFeature(() => {
    const sessionService = inject(SessionService);

    return withRemoteStorage({
      initialState,
      storage: sessionStorage,
      key: KEY,
      load: () => sessionService.getPreferences<UserPreferencesState>(),
      save: (state) => sessionService.setPreferences(state).subscribe(),
    });
  }),
  withComputed(({ theme }) => ({
    nextTheme: computed(() => ThemeCycle[theme()]),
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
