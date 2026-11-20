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
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { cleanUrl, resolveRelativeLinks } from '@core/utils/string.utils';
import { environment as env } from '@env/environment';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { defer, finalize, Observable, tap } from 'rxjs';

// =============================================================================
// Domain Types & Initial State
// =============================================================================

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
  loading: boolean;
};

/**
 * Default initial authentication flow state.
 */
const initialState: LoginState = {
  siteConfig: null,
  loading: false,
};

// =============================================================================
// Pure Helpers
// =============================================================================

/**
 * Filters a list of candidate strings by a normalized lowercase prefix.
 *
 * @param items Candidate entries to filter.
 * @param prefix Normalized lowercase prefix.
 * @returns Entries starting with the given prefix.
 */
const filterByPrefix = (items: readonly string[], prefix: string): string[] =>
  items.filter((item) => item.toLowerCase().startsWith(prefix));

/**
 * Resolves relative URLs within an external Moodle HTML notice against the site base URL.
 *
 * @param html Raw HTML fragment provided by Moodle.
 * @param baseUrl Base URL of the Moodle site.
 * @returns Resolved HTML string, or `undefined` when input is empty.
 */
const resolveNoticeHtml = (html: string | null | undefined, baseUrl: string): string | undefined =>
  html ? resolveRelativeLinks(html, baseUrl) : undefined;

// =============================================================================
// Login Store
// =============================================================================

/**
 * SignalStore managing Moodle site discovery, persisted form preferences,
 * and credentials/SSO authentication flows.
 */
export const LoginStore = signalStore(
  withState(initialState),

  // ---------------------------------------------------------------------------
  // Model Hydration & Binding
  // ---------------------------------------------------------------------------
  withComputed(() => {
    const prefs = inject(SystemPreferencesStore);

    return {
      /**
       * Initial form model state hydrated with saved user preferences.
       */
      loadedState: computed<LoginModelState>(() => ({
        ...initialModelState,
        site: prefs.site(),
        rememberSite: prefs.rememberSite(),
        username: prefs.username(),
        rememberUsername: prefs.rememberUsername(),
      })),
    };
  }),
  withProps(({ loadedState }) => ({
    /**
     * WritableSignal backing the Signal Forms model for the login form.
     */
    model: linkedSignal(() => loadedState()),
  })),

  // ---------------------------------------------------------------------------
  // Derived State (Validation, Autocomplete & Site Configuration)
  // ---------------------------------------------------------------------------
  withComputed(({ model, siteConfig }) => {
    const prefs = inject(SystemPreferencesStore);
    const trimmedSite = computed(() => model().site.trim());
    const cleanSite = computed(() => cleanUrl(trimmedSite().toLowerCase()));
    const cleanUsername = computed(() => model().username.trim().toLowerCase());

    return {
      /**
       * Whether the entered site URL uses an insecure HTTP protocol.
       */
      insecure: computed(() => cleanSite().startsWith('http:')),

      /**
       * All persisted site URLs.
       */
      savedSites: prefs.sites,

      /**
       * Saved site URLs matching the current site input prefix.
       */
      filteredSites: computed(() => filterByPrefix(prefs.sites(), cleanSite())),

      /**
       * All persisted usernames.
       */
      savedUsernames: prefs.usernames,

      /**
       * Saved usernames matching the current username input prefix.
       */
      filteredUsernames: computed(() => filterByPrefix(prefs.usernames(), cleanUsername())),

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

  // ---------------------------------------------------------------------------
  // Store Operations
  // ---------------------------------------------------------------------------
  withMethods((store) => {
    const authService = inject(AuthService);
    const sessionStore = inject(SessionStore);
    const prefs = inject(SystemPreferencesStore);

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
        patchState(store, { loading: true });
        return request$.pipe(
          tap({
            next: onSuccess,
            error: (err) => console.error(err),
          }),
          finalize(() => patchState(store, { loading: false })),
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

        return executeRequest(authService.discover(site), (siteConfig) => {
          prefs.setSitePreferences(site, rememberSite);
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
          authService.login({ site, payload: { username, password } }),
          (user) => {
            sessionStore.setUser(user);
            prefs.setUsernamePreferences(username, rememberUsername);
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

        return executeRequest(authService.loginSso({ site, payload: { token } }), (user) => {
          sessionStore.setUser(user);
        });
      },
    };
  }),
);
