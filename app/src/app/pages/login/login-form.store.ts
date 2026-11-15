import { computed, inject } from '@angular/core';
import { SiteConfig } from '@core/models/site-config';
import { User } from '@core/models/user';
import { AuthService } from '@core/services/auth.service';
import { withLoading } from '@core/stores/features/loading.feature';
import { SessionStore } from '@core/stores/session.store';
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { resolveRelativeLinks } from '@core/utils/string.utils';
import { environment as env } from '@env/environment';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { finalize, Observable, tap } from 'rxjs';
import { withLoginModel } from './login-model.feature';

/**
 * Local state of the login form.
 */
type LoginFormState = {
  siteConfig: SiteConfig | null;
};

/**
 * Initial state of the login form.
 */
const initialState: LoginFormState = {
  siteConfig: null,
};

/**
 * Login form state store.
 */
export const LoginFormStore = signalStore(
  withState(initialState),
  withLoading(),
  withLoginModel(),
  withComputed(({ model, siteConfig }) => ({
    parsedLoginInstructions: computed(() => {
      const text = siteConfig()?.loginInstructions;
      return text ? resolveRelativeLinks(text, model().site.trim()) : undefined;
    }),

    parsedMaintenanceMessage: computed(() => {
      const text = siteConfig()?.maintenanceMessage;
      return text ? resolveRelativeLinks(text, model().site.trim()) : undefined;
    }),
  })),
  withMethods((store) => {
    const authService = inject(AuthService);
    const sessionStore = inject(SessionStore);
    const systemPreferencesStore = inject(SystemPreferencesStore);

    return {
      /**
       * Returns to the first step corresponding to the Moodle site URL input.
       */
      stepBack(): void {
        store.restoreUsername();
        patchState(store, { siteConfig: null });
      },

      /**
       * Retrieves the site configuration and, on success, updates site preferences
       * and advances to the authentication step.
       */
      discover(): Observable<SiteConfig> {
        const { site, rememberSite } = store.model();

        return authService.discover(site).pipe(
          tap(() => store.startLoading()),
          tap({
            next(siteConfig): void {
              systemPreferencesStore.updateSitePreferences(site, rememberSite);
              patchState(store, { siteConfig });
            },

            error(e): void {
              console.error(e);
            },
          }),
          finalize(() => store.stopLoading()),
        );
      },

      /**
       * Authenticates the user with credentials and sets the active user in the session store.
       */
      login(): Observable<User> {
        const { site, username, password, rememberUsername } = store.model();

        return authService.login({ site, payload: { username, password } }).pipe(
          tap(() => store.startLoading()),
          tap({
            next(user): void {
              sessionStore.setUser(user);
              systemPreferencesStore.updateUsernamePreferences(username, rememberUsername);
            },

            error(e): void {
              console.error(e);
            },
          }),
          finalize(() => store.stopLoading()),
        );
      },

      /**
       * Redirects the browser to the Moodle SSO login URL with the application return scheme.
       */
      startSsoLogin(): void {
        const siteConfig = store.siteConfig();

        if (siteConfig?.loginUrl) {
          const urlscheme = encodeURIComponent(env.scheme);
          window.location.href = `${siteConfig.loginUrl}&urlscheme=${urlscheme}`;
        }
      },

      /**
       * Authenticates the user with an SSO token and sets the active user in the session store.
       */
      loginSso(token: string): Observable<User> {
        const { site } = store.model();

        return authService.loginSso({ site, payload: { token } }).pipe(
          tap(() => store.startLoading()),
          tap({
            next(user): void {
              sessionStore.setUser(user);
            },

            error(e): void {
              console.error(e);
            },
          }),
          finalize(() => store.stopLoading()),
        );
      },
    };
  }),
);
