/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { SiteConfig } from '@core/models/site-config';
import { User } from '@core/models/user';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

/**
 * Request parameters for standard username and password authentication.
 */
export type CredentialsLoginRequest = {
  /** Target Moodle site URL. */
  site: string;
  /** User credentials payload. */
  payload: {
    username: string;
    password: string;
  };
};

/**
 * Request parameters for Single Sign-On (SSO) token authentication.
 */
export type SsoTokenLoginRequest = {
  /** Target Moodle site URL. */
  site: string;
  /** Encoded SSO token payload. */
  payload: {
    token: string;
  };
};

/**
 * HTTP context token used to attach the target Moodle site URL to outgoing authentication requests.
 */
export const AuthToken = new HttpContextToken<string | null>(() => null);

/**
 * Authentication service.
 */
@Service()
export class AuthService {
  private http = inject(HttpClient);

  /**
   * Queries the site discovery endpoint to retrieve the site configuration.
   *
   * @param site Base URL of the target Moodle site.
   * @returns Observable emitting the available login options.
   */
  discover(site: string): Observable<SiteConfig> {
    return this.http.get<SiteConfig>(env.endpoints.auth.discover, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Authenticates a user using credentials.
   *
   * @param request Object containing the target Moodle site URL and credentials.
   * @returns Observable emitting the authenticated user profile.
   */
  login({ site, payload }: CredentialsLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.login, payload, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Authenticates a user using an SSO token.
   *
   * @param request Object containing the target Moodle site URL and SSO token payload.
   * @returns Observable emitting the authenticated user profile.
   */
  loginSso({ site, payload }: SsoTokenLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.loginSso, payload, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Terminates the active session in the backend.
   *
   * @returns Observable that completes once the session has been terminated.
   */
  logout(): Observable<void> {
    return this.http.get<void>(env.endpoints.auth.logout);
  }
}
