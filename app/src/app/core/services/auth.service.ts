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
 * HTTP context token used to attach target Moodle site URL to outgoing authentication requests.
 */
export const AuthToken = new HttpContextToken<string | null>(() => null);

/**
 * Authentication service.
 */
@Service()
export class AuthService {
  private http = inject(HttpClient);

  /**
   * Queries site discovery endpoint to retrieve site configuration.
   *
   * @param site Base URL of target Moodle site.
   * @returns Observable emitting available login options.
   */
  discover(site: string): Observable<SiteConfig> {
    return this.http.get<SiteConfig>(env.endpoints.auth.discover, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Authenticates user using credentials.
   *
   * @param request Object containing target Moodle site URL and credentials.
   * @returns Observable emitting authenticated user profile.
   */
  login({ site, payload }: CredentialsLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.login, payload, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Authenticates user using SSO token.
   *
   * @param request Object containing target Moodle site URL and SSO token payload.
   * @returns Observable emitting authenticated user profile.
   */
  loginSso({ site, payload }: SsoTokenLoginRequest): Observable<User> {
    return this.http.post<User>(env.endpoints.auth.loginSso, payload, {
      context: new HttpContext().set(AuthToken, site),
    });
  }

  /**
   * Terminates active session in backend.
   *
   * @returns Observable that completes once session has been terminated.
   */
  logout(): Observable<void> {
    return this.http.get<void>(env.endpoints.auth.logout);
  }
}
