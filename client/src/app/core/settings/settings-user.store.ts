/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, signal } from '@angular/core';
import { SessionService } from '@core/services/session.service';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import {
  DEFAULT_SHORTCUTS,
  ShortcutAction,
  ShortcutConfig,
  ShortcutsState,
} from '@shared/utils/shortcut.util';
import { Observable, finalize, map, of, take, tap } from 'rxjs';
import { SettingsSystemStore } from './settings-system.store';
import { withAppearance } from './settings.feature';
import {
  AppLocale,
  AppearanceState,
  Palette,
  SETTINGS_USER_STORAGE_KEY,
  Theme,
  isAppLocale,
  isPalette,
  isTheme,
} from './settings.model';

type SettingsUserSpecificState = {
  shortcuts: ShortcutsState;
};

/** Complete state slice for authenticated user settings. */
export type SettingsUserState = AppearanceState & SettingsUserSpecificState;

const specificInitialState: SettingsUserSpecificState = {
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

function readUserCache(): Partial<SettingsUserState> | null {
  try {
    const raw = sessionStorage.getItem(SETTINGS_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<SettingsUserState>) : null;
  } catch {
    return null;
  }
}

function writeUserCache(state: SettingsUserState): void {
  try {
    sessionStorage.setItem(SETTINGS_USER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Root NgRx SignalStore managing persistent user settings synchronized per authenticated
 * session via `sessionStorage` and {@link SessionService}.
 *
 * Inherits current {@link SettingsSystemStore} defaults when the backend returns an empty `{}`
 * object, and evicts `sessionStorage` upon logout.
 */
export const SettingsUserStore = signalStore(
  { providedIn: 'root' },

  withAppearance(),

  withState<SettingsUserSpecificState>(specificInitialState),

  withMethods(
    (
      store,
      sessionService = inject(SessionService),
      settingsSystem = inject(SettingsSystemStore),
    ) => {
      const isLoading = signal(false);
      let isHydrated = false;

      const toSnapshot = (): SettingsUserState => ({
        locale: store.locale(),
        theme: store.theme(),
        palette: store.palette(),
        shortcuts: store.shortcuts(),
      });

      const normalizeState = (raw: Partial<SettingsUserState>): SettingsUserState => ({
        locale: isAppLocale(raw.locale) ? raw.locale : settingsSystem.locale(),
        theme: isTheme(raw.theme) ? raw.theme : settingsSystem.theme(),
        palette: isPalette(raw.palette) ? raw.palette : settingsSystem.palette(),
        shortcuts: { ...DEFAULT_SHORTCUTS, ...raw.shortcuts },
      });

      const persist = (onSettled?: () => void): void => {
        const snapshot = toSnapshot();
        writeUserCache(snapshot);
        sessionService
          .setStorage(snapshot)
          .pipe(finalize(() => onSettled?.()))
          .subscribe();
      };

      return {
        /** Whether initial hydration of user settings is still in progress. */
        isLoading: isLoading.asReadonly(),

        /**
         * Hydrates user settings from `sessionStorage` if cached or fetches them from
         * {@link SessionService}. Inherits {@link SettingsSystemStore} appearance defaults
         * for any unset properties.
         *
         * @param force Forces re-reading from cache/backend even if already hydrated.
         * @returns Observable completing once user settings are ready.
         */
        hydrate(force = false): Observable<void> {
          if (isHydrated && !force) {
            return of(void 0);
          }

          const cached = readUserCache();
          if (cached) {
            patchState(store, normalizeState(cached));
            isHydrated = true;
            isLoading.set(false);
            return of(void 0);
          }

          isLoading.set(true);
          return sessionService.getStorage<Partial<SettingsUserState>>().pipe(
            take(1),
            tap({
              next: (remote) => {
                const normalized = normalizeState(remote ?? {});
                writeUserCache(normalized);
                patchState(store, normalized);
                isHydrated = true;
              },
              error: (err) => {
                patchState(store, normalizeState({}));
                isHydrated = true;
                console.error('Failed to load user settings:', err);
              },
            }),
            map(() => void 0),
            finalize(() => isLoading.set(false)),
          );
        },

        /**
         * Evicts cached user settings from `sessionStorage` and resets in-memory state
         * back to {@link SettingsSystemStore} defaults upon logout.
         */
        clear(): void {
          isHydrated = false;
          isLoading.set(false);
          sessionStorage.removeItem(SETTINGS_USER_STORAGE_KEY);
          patchState(store, normalizeState({}));
        },

        /** Updates the user UI locale, persists it, and invokes `onPersisted` on completion. */
        setLocale(locale: AppLocale, onPersisted?: () => void): void {
          if (locale === store.locale()) return;
          store.patchLocale(locale);
          persist(onPersisted);
        },

        /** Cycles the user theme mode and persists the update. */
        toggleTheme(): void {
          store.patchTheme(store.nextTheme());
          persist();
        },

        /** Sets the user theme mode and persists the update. */
        setTheme(theme: Theme): void {
          store.patchTheme(theme);
          persist();
        },

        /** Updates the user visual color palette and persists the update. */
        setPalette(palette: Palette): void {
          store.patchPalette(palette);
          persist();
        },

        /**
         * Updates the keybinding configuration for a single shortcut action and persists it.
         *
         * @param action Target shortcut action identifier.
         * @param config Keybinding configuration to assign.
         */
        setShortcut(action: ShortcutAction, config: ShortcutConfig): void {
          patchState(store, {
            shortcuts: { ...store.shortcuts(), [action]: config },
          });
          persist();
        },

        /**
         * Replaces the complete keyboard shortcuts map and persists it.
         *
         * @param shortcuts Complete shortcuts map.
         */
        setShortcuts(shortcuts: ShortcutsState): void {
          patchState(store, { shortcuts });
          persist();
        },

        /**
         * Restores all keyboard shortcuts to {@link DEFAULT_SHORTCUTS} and persists them.
         */
        resetShortcuts(): void {
          patchState(store, {
            shortcuts: { ...DEFAULT_SHORTCUTS },
          });
          persist();
        },
      };
    },
  ),
);
