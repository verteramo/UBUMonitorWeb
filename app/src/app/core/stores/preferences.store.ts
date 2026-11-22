/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, Injector } from '@angular/core';
import { SessionStore } from '@core/stores/session.store';
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';
import { signalStore, withProps } from '@ngrx/signals';

/**
 * Unified root preferences store exposing `activeStore` as computed reference over
 * {@link UserPreferencesStore} (when authenticated) or {@link SystemPreferencesStore} (otherwise).
 */
export const PreferencesStore = signalStore(
  { providedIn: 'root' },
  withProps(() => {
    const injector = inject(Injector);
    const sessionStore = inject(SessionStore);

    return {
      /** Active underlying preferences store resolved lazily from current user session state. */
      activeStore: computed(() =>
        sessionStore.user() != null
          ? injector.get(UserPreferencesStore)
          : injector.get(SystemPreferencesStore),
      ),
    };
  }),
);
