/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, linkedSignal } from '@angular/core';
import { SiteConfig } from '@core/models/site-config';
import { User } from '@core/models/user';
import { AuthService } from '@core/services/auth.service';
import { SessionStore } from '@core/stores/session.store';
import { SystemSettingsStore } from '@core/stores/system-settings.store';
import { cleanUrl, resolveRelativeLinks } from '@core/utils/string.util';
import { environment as env } from '@env/environment';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { Observable, defer, finalize, tap } from 'rxjs';

/******************************************************************************
 * Domain Types & Initial State
 ******************************************************************************/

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
  siteConfig: SiteConfig | null;
  isLoading: boolean;
};

/**
 * Default initial authentication flow state.
 */
const initialState: LoginState = {
  siteConfig: null,
  isLoading: false,
};

/******************************************************************************
 * Pure Helpers
 ******************************************************************************/

/**
 * Resolves relative URLs within an external Moodle HTML notice against the site base URL.
 *
 * @param html Raw HTML fragment provided by Moodle.
 * @param baseUrl Base URL of the Moodle site.
 * @returns Resolved HTML string, or `undefined` when input is empty.
 */
const resolveNoticeHtml = (html: string | null | undefined, baseUrl: string): string | undefined =>
  html ? resolveRelativeLinks(html, baseUrl) : undefined;

/******************************************************************************
 * Login Store
 ******************************************************************************/

/**
 * SignalStore managing Moodle site discovery, persisted form preferences,
 * and credentials/SSO authentication flows.
 */
export const LoginStore = signalStore(
  withState(initialState),

  /****************************************************************************
   * Dependencies
   ****************************************************************************/
  withProps(() => ({
    _authService: inject(AuthService),
    _sessionStore: inject(SessionStore),
    _systemSettings: inject(SystemSettingsStore),
  })),

  /****************************************************************************
   * Model Hydration & Binding
   ****************************************************************************/
  withComputed(({ _systemSettings }) => ({
    /**
     * Initial form model state hydrated with saved user preferences.
     */
    loadedState: computed<LoginModelState>(() => ({
      ...initialModelState,
      site: _systemSettings.site(),
      rememberSite: _systemSettings.rememberSite(),
      username: _systemSettings.username(),
      rememberUsername: _systemSettings.rememberUsername(),
    })),
  })),

  withProps(({ loadedState }) => ({
    /**
     * WritableSignal backing the Signal Forms model for the login form.
     */
    model: linkedSignal(() => loadedState()),
  })),

  /****************************************************************************
   * Derived State (Validation, Saved Candidates & Site Configuration)
   ****************************************************************************/
  withComputed(({ model, siteConfig, _systemSettings }) => {
    const trimmedSite = computed(() => model().site.trim());
    const cleanSite = computed(() => cleanUrl(trimmedSite().toLowerCase()));

    return {
      /**
       * Whether the entered site URL uses an insecure HTTP protocol.
       */
      isInsecure: computed(() => cleanSite().startsWith('http:')),

      /**
       * All persisted site URLs.
       */
      savedSites: _systemSettings.sites,

      /**
       * All persisted usernames.
       */
      savedUsernames: _systemSettings.usernames,

      /**
       * Login instructions HTML with relative links resolved against the site URL.
       */
      parsedLoginInstructions: computed(() =>
        resolveNoticeHtml(siteConfig()?.loginInstructions, trimmedSite()),
      ),

      /**
       * Maintenance message HTML with relative links resolved against the site URL.
       */
      parsedMaintenanceMessage: computed(() =>
        resolveNoticeHtml(siteConfig()?.maintenanceMessage, trimmedSite()),
      ),
    };
  }),

  /****************************************************************************
   * Store Operations
   ****************************************************************************/
  withMethods((store) => {
    const { _authService, _sessionStore, _systemSettings } = store;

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
     * Merges a partial update into the writable form model signal.
     *
     * @param partial Partial form model fields to update.
     */
    const patchModel = (partial: Partial<LoginModelState>): void => {
      store.model.update((state) => ({ ...state, ...partial }));
    };

    /**
     * Updates the site-related fields of the form model from a source state.
     *
     * @param source State providing `site` and `rememberSite` values.
     */
    const patchSiteFields = ({ site, rememberSite }: LoginModelState): void => {
      patchModel({ site, rememberSite });
    };

    /**
     * Updates the username-related fields of the form model from a source state.
     *
     * @param source State providing `username` and `rememberUsername` values.
     */
    const patchUsernameFields = ({ username, rememberUsername }: LoginModelState): void => {
      patchModel({ username, rememberUsername });
    };

    return {
      /**
       * Resets the site-related fields to their default empty values.
       */
      cleanSite(): void {
        patchSiteFields(initialModelState);
      },

      /**
       * Restores the site-related fields from saved user preferences.
       */
      restoreSite(): void {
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
        patchUsernameFields(store.loadedState());
        patchState(store, { siteConfig: null });
      },

      /**
       * Queries the Moodle site configuration, persists site preferences,
       * and optionally advances the store state.
       *
       * @param updateState Whether to store the retrieved configuration in state.
       * @returns Observable emitting the discovered {@link SiteConfig}.
       */
      discover(updateState = true): Observable<SiteConfig> {
        const { site, rememberSite } = store.model();

        return executeRequest(_authService.discover(site), (siteConfig) => {
          _systemSettings.setSitePreferences(site, rememberSite);
          if (updateState) {
            patchState(store, { siteConfig });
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

        return executeRequest(
          _authService.login({ site, payload: { username, password } }),
          (user) => {
            _sessionStore.setUser(user);
            _systemSettings.setUsernamePreferences(username, rememberUsername);
          },
        );
      },

      /**
       * Redirects the browser to the Moodle SSO launch URL with the application return scheme.
       */
      startSsoLogin(): void {
        const loginUrl = store.siteConfig()?.loginUrl;

        if (loginUrl) {
          const urlscheme = encodeURIComponent(env.scheme);
          window.location.href = `${loginUrl}&urlscheme=${urlscheme}`;
        }
      },

      /**
       * Exchanges an SSO callback token for an authenticated user session.
       *
       * @param token Encoded SSO token returned by Moodle.
       * @returns Observable emitting the authenticated {@link User}.
       */
      loginSso(token: string): Observable<User> {
        const { site } = store.model();

        return executeRequest(_authService.loginSso({ site, payload: { token } }), (user) => {
          _sessionStore.setUser(user);
        });
      },
    };
  }),
);
