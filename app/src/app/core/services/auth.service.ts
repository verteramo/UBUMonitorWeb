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
 * Request payload for credential-based authentication.
 */
export type CredentialsLoginRequest = {
  site: string;
  payload: {
    username: string;
    password: string;
  };
};

/**
 * Request payload for Single Sign-On (SSO) token authentication.
 */
export type SsoTokenLoginRequest = {
  site: string;
  payload: {
    token: string;
  };
};

/**
 * HTTP context token carrying the target Moodle site URL for outgoing authentication requests.
 */
export const SiteToken = new HttpContextToken<string | null>(() => null);

/**
 * Authentication service.
 */
@Service()
export class AuthService {
  private http = inject(HttpClient);

  /**
   * Retrieves public site configuration and available login methods.
   *
   * @param site Target Moodle site URL.
   * @returns Observable emitting the site configuration.
   */
  discover(site: string): Observable<SiteConfig> {
    return this.http.get<SiteConfig>(env.endpoints.auth.discover, {
      context: new HttpContext().set(SiteToken, site),
    });
  }

  /**
   * Authenticates a user with username and password.
   *
   * @param request Site URL and user credentials.
   * @returns Observable emitting the authenticated user.
   */
  login({ site, payload }: CredentialsLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.login, payload, {
      context: new HttpContext().set(SiteToken, site),
    });
  }

  /**
   * Authenticates a user with an SSO token.
   *
   * @param request Site URL and SSO token payload.
   * @returns Observable emitting the authenticated user.
   */
  loginSso({ site, payload }: SsoTokenLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.loginSso, payload, {
      context: new HttpContext().set(SiteToken, site),
    });
  }

  /**
   * Terminates the active backend session.
   *
   * @returns Observable completing once the session is closed.
   */
  logout(): Observable<void> {
    return this.http.get<void>(env.endpoints.auth.logout);
  }
}
