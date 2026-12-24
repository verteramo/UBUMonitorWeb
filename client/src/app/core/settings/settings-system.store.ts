/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, signal } from '@angular/core';
import { StorageService } from '@core/services/storage.service';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { cleanUrl } from '@shared/utils/string.util';
import { Observable, finalize, map, of, take, tap } from 'rxjs';
import { withAppearance } from './settings.feature';
import {
  AppLocale,
  AppearanceState,
  Palette,
  SETTINGS_SYSTEM_STORAGE_KEY,
  Theme,
  appearanceInitialState,
  isAppLocale,
  isPalette,
  isTheme,
} from './settings.model';
import { resolveDocumentLocale } from './settings.runtime';

type SettingsSystemSpecificState = {
  sites: string[];
  usernames: string[];
  rememberSite: boolean;
  rememberUsername: boolean;
};

/** Complete state slice for persistent public system settings. */
export type SettingsSystemState = AppearanceState & SettingsSystemSpecificState;

const specificInitialState: SettingsSystemSpecificState = {
  sites: [],
  usernames: [],
  rememberSite: false,
  rememberUsername: false,
};

function readSystemCache(): Partial<SettingsSystemState> | null {
  try {
    const raw = localStorage.getItem(SETTINGS_SYSTEM_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<SettingsSystemState>) : null;
  } catch {
    return null;
  }
}

function writeSystemCache(state: SettingsSystemState): void {
  try {
    localStorage.setItem(SETTINGS_SYSTEM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Root NgRx SignalStore managing persistent application-wide system settings synchronized
 * with `localStorage` and the public sidecar endpoint ({@link StorageService}).
 *
 * Serves as the source of truth on the login view and as the inheritance baseline
 * for authenticated users whose remote profile has not yet defined custom preferences.
 */
export const SettingsSystemStore = signalStore(
  { providedIn: 'root' },

  withAppearance(),

  withState<SettingsSystemSpecificState>(specificInitialState),

  withComputed(({ sites, usernames }) => ({
    /** Most recently used site URL, or empty string when none is stored. */
    site: computed(() => sites()[0] ?? ''),

    /** Most recently used username, or empty string when none is stored. */
    username: computed(() => usernames()[0] ?? ''),
  })),

  withMethods((store, storageService = inject(StorageService)) => {
    const isLoading = signal(false);
    let isHydrated = false;

    const toSnapshot = (): SettingsSystemState => ({
      locale: store.locale(),
      theme: store.theme(),
      palette: store.palette(),
      sites: store.sites(),
      usernames: store.usernames(),
      rememberSite: store.rememberSite(),
      rememberUsername: store.rememberUsername(),
    });

    const normalizeState = (raw: Partial<SettingsSystemState>): SettingsSystemState => ({
      locale: isAppLocale(raw.locale) ? raw.locale : resolveDocumentLocale(),
      theme: isTheme(raw.theme) ? raw.theme : appearanceInitialState.theme,
      palette: isPalette(raw.palette) ? raw.palette : appearanceInitialState.palette,
      sites: Array.isArray(raw.sites) ? raw.sites : [],
      usernames: Array.isArray(raw.usernames) ? raw.usernames : [],
      rememberSite: Boolean(raw.rememberSite),
      rememberUsername: Boolean(raw.rememberUsername),
    });

    const persist = (onSettled?: () => void): void => {
      const snapshot = toSnapshot();
      writeSystemCache(snapshot);
      storageService
        .setPublic(snapshot)
        .pipe(finalize(() => onSettled?.()))
        .subscribe();
    };

    return {
      /** Whether initial hydration of system settings is still in progress. */
      isLoading: isLoading.asReadonly(),

      /**
       * Hydrates system settings from `localStorage` if cached or fetches them once from
       * {@link StorageService}. Subsequent calls resolve immediately unless `force` is `true`.
       *
       * @param force Forces re-reading from cache/backend even if already hydrated.
       * @returns Observable completing once system settings are ready.
       */
      hydrate(force = false): Observable<void> {
        if (isHydrated && !force) {
          return of(void 0);
        }

        const cached = readSystemCache();
        if (cached) {
          patchState(store, normalizeState(cached));
          isHydrated = true;
          isLoading.set(false);
          return of(void 0);
        }

        isLoading.set(true);
        return storageService.getPublic<Partial<SettingsSystemState>>().pipe(
          take(1),
          tap({
            next: (remote) => {
              const normalized = normalizeState(remote ?? {});
              writeSystemCache(normalized);
              patchState(store, normalized);
              isHydrated = true;
            },
            error: (err) => {
              patchState(store, normalizeState({}));
              isHydrated = true;
              console.error('Failed to load system settings:', err);
            },
          }),
          map(() => void 0),
          finalize(() => isLoading.set(false)),
        );
      },

      /** Updates the system UI locale, persists it, and invokes `onPersisted` on completion. */
      setLocale(locale: AppLocale, onPersisted?: () => void): void {
        if (locale === store.locale()) return;
        store.patchLocale(locale);
        persist(onPersisted);
      },

      /** Cycles the system theme mode and persists the update. */
      toggleTheme(): void {
        store.patchTheme(store.nextTheme());
        persist();
      },

      /** Sets the system theme mode and persists the update. */
      setTheme(theme: Theme): void {
        store.patchTheme(theme);
        persist();
      },

      /** Updates the system visual color palette and persists the update. */
      setPalette(palette: Palette): void {
        store.patchPalette(palette);
        persist();
      },

      /**
       * Updates site URL history and `rememberSite` flag, prepending the normalized URL
       * without duplicates when `rememberSite` is enabled.
       *
       * @param site Site URL to record when {@link rememberSite} is `true`.
       * @param rememberSite Whether site URLs should be remembered.
       */
      setSitePreferences(site: string, rememberSite: boolean): void {
        const sites = rememberSite
          ? [...new Set([cleanUrl(site), ...store.sites()])]
          : store.sites();
        patchState(store, { rememberSite, sites });
        persist();
      },

      /**
       * Updates username history and `rememberUsername` flag, prepending the username
       * without duplicates when `rememberUsername` is enabled.
       *
       * @param username Username to record when {@link rememberUsername} is `true`.
       * @param rememberUsername Whether usernames should be remembered.
       */
      setUsernamePreferences(username: string, rememberUsername: boolean): void {
        const usernames = rememberUsername
          ? [...new Set([username, ...store.usernames()])]
          : store.usernames();
        patchState(store, { rememberUsername, usernames });
        persist();
      },
    };
  }),
);
