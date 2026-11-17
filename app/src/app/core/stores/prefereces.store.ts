/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, Injector } from '@angular/core';
import { SessionStore } from '@core/stores/session.store';
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';
import { Palette } from '@core/utils/style.utils';
import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';

/**
 * Unified preferences store acting as a transparent facade over
 * [UserPreferencesStore] and [SystemPreferencesStore] depending on session state.
 */
export const PreferencesStore = signalStore(
  { providedIn: 'root' },
  withProps(() => {
    const injector = inject(Injector);
    const sessionStore = inject(SessionStore);

    return {
      activeStore: computed(() =>
        sessionStore.user() != null
          ? injector.get(UserPreferencesStore)
          : injector.get(SystemPreferencesStore),
      ),
    };
  }),
  withComputed(({ activeStore }) => ({
    theme: computed(() => activeStore().theme()),
    nextTheme: computed(() => activeStore().nextTheme()),
    palette: computed(() => activeStore().palette()),
  })),
  withMethods(({ activeStore }) => ({
    toggleTheme(): void {
      activeStore().toggleTheme();
    },
    setPalette(palette: Palette): void {
      activeStore().setPalette(palette);
    },
  })),
);
