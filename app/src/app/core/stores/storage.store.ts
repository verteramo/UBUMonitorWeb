/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, Injector } from '@angular/core';
import { SessionStore } from '@core/stores/session.store';
import { SystemSettingsStore } from '@core/stores/system-settings.store';
import { UserStorageStore } from '@core/stores/user-storage.store';
import { signalStore, withProps } from '@ngrx/signals';

/**
 * Root store exposing `activeStore` as a computed reference over {@link UserStorageStore}
 * when authenticated, or {@link SystemSettingsStore} otherwise.
 */
export const StorageStore = signalStore(
  { providedIn: 'root' },
  withProps(() => {
    const injector = inject(Injector);
    const sessionStore = inject(SessionStore);

    return {
      /** Active underlying storage store resolved from current user session state. */
      activeStore: computed(() =>
        sessionStore.user() != null
          ? injector.get(UserStorageStore)
          : injector.get(SystemSettingsStore),
      ),
    };
  }),
);
