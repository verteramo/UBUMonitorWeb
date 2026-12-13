/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, effect, inject, untracked } from '@angular/core';
import { PlatformService } from '@core/platform/platform.service';
import { SessionStore } from '@core/stores/session.store';
import { signalStore, withComputed, withHooks, withMethods } from '@ngrx/signals';
import { Observable, map, shareReplay, switchMap, tap } from 'rxjs';
import { SettingsSystemStore } from './settings-system.store';
import { SettingsUserStore } from './settings-user.store';
import { AppLocale, Palette, SettingsFacade, Theme } from './settings.model';
import { resolveDocumentLocale } from './settings.runtime';

/**
 * Session-scoped guard key preventing consecutive reload loops for the same target locale
 * if the document root fails to reflect the persisted locale on reload.
 */
const LOCALE_RELOAD_GUARD_KEY = 'ubumonitor.locale.reload.guard';

/**
 * Unified root NgRx SignalStore facade implementing {@link SettingsFacade}.
 *
 * Delegates reactive appearance state and mutations to {@link SettingsUserStore} when
 * authenticated or {@link SettingsSystemStore} otherwise, orchestrates deterministic
 * hydration across authentication transitions, and performs a single clean document reload
 * whenever the resolved `locale` differs from `<html lang>` (deferring reloads while an
 * incoming SSO deep-link token is awaiting consumption).
 */
export const SettingsStore = signalStore(
  { providedIn: 'root' },

  withComputed(
    (
      _store,
      session = inject(SessionStore),
      settingsSystem = inject(SettingsSystemStore),
      settingsUser = inject(SettingsUserStore),
    ) => {
      const active = computed(() => (session.isAuthenticated() ? settingsUser : settingsSystem));

      return {
        /** Whether initial hydration of the active settings store is still in progress. */
        isLoading: computed(() => active().isLoading()),

        /** Active UI locale identifier (`'en'` or `'es'`). */
        locale: computed(() => active().locale()),

        /** Active theme mode (`'system'`, `'light'`, or `'dark'`). */
        theme: computed(() => active().theme()),

        /** Next theme mode in the cyclic {@link ThemeCycle} sequence. */
        nextTheme: computed(() => active().nextTheme()),

        /** Whether the resolved active color scheme is effectively dark. */
        isDarkTheme: computed(() => active().isDarkTheme()),

        /** Active visual color palette identifier. */
        palette: computed(() => active().palette()),
      };
    },
  ),

  withMethods(
    (
      store,
      session = inject(SessionStore),
      platform = inject(PlatformService),
      settingsSystem = inject(SettingsSystemStore),
      settingsUser = inject(SettingsUserStore),
    ) => {
      let lastAuthState: boolean | null = null;
      let initialReady$: Observable<void> | null = null;

      const active = () => (session.isAuthenticated() ? settingsUser : settingsSystem);

      const reloadIfLocaleChanged = (targetLocale: AppLocale = store.locale()): void => {
        const documentLocale = resolveDocumentLocale();

        if (targetLocale === documentLocale) {
          sessionStorage.removeItem(LOCALE_RELOAD_GUARD_KEY);
          return;
        }

        // Never reload before an incoming SSO deep-link token has been consumed
        if (platform.pendingDeepLink() !== null) return;

        // Prevent infinite reload loops if a reload for this exact target locale already occurred
        if (sessionStorage.getItem(LOCALE_RELOAD_GUARD_KEY) === targetLocale) {
          sessionStorage.removeItem(LOCALE_RELOAD_GUARD_KEY);
          return;
        }

        sessionStorage.setItem(LOCALE_RELOAD_GUARD_KEY, targetLocale);
        window.location.reload();
      };

      const hydrateForAuthState = (isAuthenticated: boolean): Observable<void> => {
        if (isAuthenticated) {
          return settingsSystem.hydrate().pipe(switchMap(() => settingsUser.hydrate()));
        }

        if (lastAuthState === true) {
          settingsUser.clear();
        }
        return settingsSystem.hydrate();
      };

      return {
        /**
         * Ensures the active settings store for the current authentication state is hydrated
         * and reloads the document if the resolved locale differs from `<html lang>`.
         *
         * Shares the in-flight initialization observable across concurrent callers so initial
         * hydration runs exactly once.
         *
         * @returns Observable completing once active settings are ready.
         */
        whenReady(): Observable<void> {
          if (initialReady$) {
            return initialReady$;
          }

          const isAuthenticated = session.isAuthenticated();
          lastAuthState = isAuthenticated;

          initialReady$ = hydrateForAuthState(isAuthenticated).pipe(
            tap(() => reloadIfLocaleChanged()),
            map(() => void 0),
            shareReplay(1),
          );

          return initialReady$;
        },

        /**
         * Reconciles active store lifecycle when authentication state changes reactively
         * (e.g., on login, logout, or external session reset).
         *
         * @param isAuthenticated Current authentication status.
         */
        reconcileAuthState(isAuthenticated: boolean): void {
          if (lastAuthState === null || lastAuthState === isAuthenticated) return;

          const previousAuthState = lastAuthState;
          lastAuthState = isAuthenticated;

          const hydration$ = isAuthenticated
            ? settingsSystem.hydrate().pipe(switchMap(() => settingsUser.hydrate()))
            : (() => {
                if (previousAuthState) {
                  settingsUser.clear();
                }
                return settingsSystem.hydrate();
              })();

          hydration$.subscribe(() => {
            reloadIfLocaleChanged();
          });
        },

        /** Updates the active UI locale and reloads once backend persistence settles. */
        setLocale(locale: AppLocale): void {
          sessionStorage.removeItem(LOCALE_RELOAD_GUARD_KEY);
          active().setLocale(locale, () => reloadIfLocaleChanged(locale));
        },

        /** Cycles the active theme mode. */
        toggleTheme(): void {
          active().toggleTheme();
        },

        /** Sets the active theme mode. */
        setTheme(theme: Theme): void {
          active().setTheme(theme);
        },

        /** Updates the active visual color palette. */
        setPalette(palette: Palette): void {
          active().setPalette(palette);
        },
      } satisfies Omit<
        SettingsFacade,
        'isLoading' | 'locale' | 'theme' | 'nextTheme' | 'isDarkTheme' | 'palette'
      > & {
        whenReady(): Observable<void>;
        reconcileAuthState(isAuthenticated: boolean): void;
      };
    },
  ),

  withHooks({
    onInit(store) {
      const session = inject(SessionStore);

      // Kick off initial hydration immediately at root startup so App splash resolves
      // before any routed components are mounted.
      store.whenReady().subscribe();

      effect(() => {
        const isAuthenticated = session.isAuthenticated();
        untracked(() => store.reconcileAuthState(isAuthenticated));
      });
    },
  }),
);
