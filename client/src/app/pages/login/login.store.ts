/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, linkedSignal } from '@angular/core';
import { Site } from '@core/models/site';
import { User } from '@core/models/user';
import { PlatformService } from '@core/platform/platform.service';
import { AuthService } from '@core/services/auth.service';
import { SettingsSystemStore } from '@core/settings/settings-system.store';
import { SettingsStore } from '@core/settings/settings.store';
import { withStorage } from '@core/stores/features/storage.feature';
import { SessionStore } from '@core/stores/session.store';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { cleanUrl } from '@shared/utils/string.util';
import { Observable, defer, finalize, map, switchMap, tap } from 'rxjs';

/******************************************************************************
 * Domain Types & Initial State
 ******************************************************************************/

const LOGIN_STORAGE_KEY = 'login';

/**
 * Form fields model for the multi-step login workflow.
 */
export type LoginModelState = {
  site: string;
  username: string;
  password: string;
  rememberSite: boolean;
  rememberUsername: boolean;
};

/**
 * Default empty values for the login form model.
 */
const initialModelState: LoginModelState = {
  site: '',
  username: '',
  password: '',
  rememberSite: false,
  rememberUsername: false,
};

/**
 * Internal authentication flow state.
 */
type LoginState = {
  site: string;
  siteConfig: Site | null;
  isLoading: boolean;
};

/**
 * Default initial authentication flow state.
 */
const initialState: LoginState = {
  site: '',
  siteConfig: null,
  isLoading: false,
};

/******************************************************************************
 * Login Store
 ******************************************************************************/

/**
 * Component-scoped SignalStore managing Moodle site discovery, persisted form preferences,
 * ephemeral discovery step survival across page reloads, and credentials/SSO authentication flows.
 */
export const LoginStore = signalStore(
  withState<LoginState>(initialState),

  withStorage<LoginState>(sessionStorage, LOGIN_STORAGE_KEY, {
    clearOnDestroy: true,
    pick: ['site', 'siteConfig'],
    shouldPersist: (state) =>
      state.siteConfig !== null && state.siteConfig.status !== 'MAINTENANCE',
  }),

  /****************************************************************************
   * Dependencies
   ****************************************************************************/
  withProps(() => ({
    authService: inject(AuthService),
    sessionStore: inject(SessionStore),
    settingsSystem: inject(SettingsSystemStore),
    settingsStore: inject(SettingsStore),
    platformService: inject(PlatformService),
  })),

  /****************************************************************************
   * Model Hydration & Binding
   ****************************************************************************/
  withComputed(({ site, settingsSystem }) => ({
    /**
     * Initial form model state hydrated with saved user preferences and any
     * ephemeral discovered site restored across page reloads.
     */
    loadedState: computed<LoginModelState>(() => ({
      ...initialModelState,
      site: site() || settingsSystem.site(),
      rememberSite: settingsSystem.rememberSite(),
      username: settingsSystem.username(),
      rememberUsername: settingsSystem.rememberUsername(),
    })),
  })),

  withProps(({ loadedState }) => ({
    /**
     * WritableSignal backing the Signal Forms model for the login form.
     */
    model: linkedSignal(() => loadedState()),
  })),

  /****************************************************************************
   * Derived State (Validation & Saved Candidates)
   ********************************************/
  withComputed(({ model, settingsSystem }) => {
    const cleanSite = computed(() => cleanUrl(model().site.trim().toLowerCase()));

    return {
      /**
       * Whether the entered site URL uses an insecure HTTP protocol.
       */
      isInsecure: computed(() => cleanSite().startsWith('http:')),

      /**
       * All persisted site URLs.
       */
      savedSites: settingsSystem.sites,

      /**
       * All persisted usernames.
       */
      savedUsernames: settingsSystem.usernames,
    };
  }),

  /****************************************************************************
   * Store Operations
   ****************************************************************************/
  withMethods((store) => {
    const { authService, sessionStore, settingsSystem, settingsStore, platformService } = store;

    /**
     * Wraps an asynchronous request with loading state tracking, success handling,
     * and error logging.
     *
     * @template T Response payload type.
     * @param request$ Observable HTTP request to execute.
     * @param onSuccess Callback invoked upon successful emission.
     * @returns Tracked observable stream.
     */
    const executeRequest = <T>(
      request$: Observable<T>,
      onSuccess: (value: T) => void,
    ): Observable<T> =>
      defer(() => {
        patchState(store, { isLoading: true });
        return request$.pipe(
          tap({
            next: onSuccess,
            error: (err) => console.error(err),
          }),
          finalize(() => patchState(store, { isLoading: false })),
        );
      });

    /**
     * Finalizes authenticated session setup by hydrating user settings before navigating.
     * Navigates to `/course` first so any locale-triggered reload lands directly on the
     * authenticated route.
     *
     * @param user Authenticated user profile.
     * @returns Observable emitting the authenticated {@link User} once settings are synchronized.
     */
    const completeAuthentication = (user: User): Observable<User> => {
      patchState(store, { site: '', siteConfig: null });
      store.clearStorage();
      sessionStore.setUser(user, true);

      return settingsStore.whenReady().pipe(map(() => user));
    };

    const patchModel = (partial: Partial<LoginModelState>): void => {
      store.model.update((state) => ({ ...state, ...partial }));
    };

    const patchSiteFields = ({ site, rememberSite }: LoginModelState): void => {
      patchModel({ site, rememberSite });
    };

    const patchUsernameFields = ({ username, rememberUsername }: LoginModelState): void => {
      patchModel({ username, rememberUsername });
    };

    return {
      /**
       * Resets the site-related fields to their default empty values.
       */
      cleanSite(): void {
        patchState(store, { site: '', siteConfig: null });
        patchSiteFields(initialModelState);
      },

      /**
       * Restores the site-related fields from saved user preferences.
       */
      restoreSite(): void {
        patchState(store, { site: '', siteConfig: null });
        patchSiteFields(store.loadedState());
      },

      /**
       * Resets the username-related fields to their default empty values.
       */
      cleanUsername(): void {
        patchUsernameFields(initialModelState);
      },

      /**
       * Restores the username-related fields from saved user preferences.
       */
      restoreUsername(): void {
        patchUsernameFields(store.loadedState());
      },

      /**
       * Returns to the initial Moodle site discovery step and restores username preferences.
       */
      stepBack(): void {
        const currentSite = store.model().site;
        patchState(store, { site: '', siteConfig: null });
        patchModel({
          site: currentSite,
          username: store.loadedState().username,
          rememberUsername: store.loadedState().rememberUsername,
        });
      },

      /**
       * Queries the Moodle site configuration, persists site preferences,
       * and optionally advances the store state.
       *
       * @param updateState Whether to store the retrieved configuration in state.
       * @returns Observable emitting the discovered {@link Site}.
       */
      discover(updateState = true): Observable<Site> {
        const { site, rememberSite } = store.model();

        return executeRequest(authService.discover(site), (siteConfig) => {
          settingsSystem.setSitePreferences(site, rememberSite);
          if (updateState) {
            patchState(store, { site, siteConfig });
          }
        });
      },

      /**
       * Authenticates the user with username/password credentials and initializes the session.
       *
       * @returns Observable emitting the authenticated {@link User}.
       */
      login(): Observable<User> {
        const { site, username, password, rememberUsername } = store.model();

        return executeRequest(authService.login(site, username, password), () => {
          settingsSystem.setUsernamePreferences(username, rememberUsername);
        }).pipe(switchMap((user) => completeAuthentication(user)));
      },

      /**
       * Launches the Moodle SSO flow using the active platform's return URL scheme.
       */
      startSsoLogin(): void {
        const loginUrl = store.siteConfig()?.loginUrl;
        if (!loginUrl) return;

        const scheme = encodeURIComponent(platformService.scheme);
        void platformService.openExternalUrl(`${loginUrl}&urlscheme=${scheme}`);
      },

      /**
       * Clears any stale session state and exchanges an SSO callback token
       * for an authenticated user session.
       *
       * @param token Encoded SSO token returned by Moodle.
       * @returns Observable emitting the authenticated {@link User}.
       */
      loginSso(token: string): Observable<User> {
        sessionStore.reset();

        return executeRequest(authService.loginSso(token), (user) => {
          settingsSystem.setSitePreferences(user.siteUrl, store.model().rememberSite);
        }).pipe(switchMap((user) => completeAuthentication(user)));
      },
    };
  }),
);
