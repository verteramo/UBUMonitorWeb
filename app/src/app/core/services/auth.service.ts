/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Site } from '@core/models/site';
import { User } from '@core/models/user';
import { environment as env } from '@env/environment';
import { Observable } from 'rxjs';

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
  discover(site: string): Observable<Site> {
    return this.http.get<Site>(env.endpoints.auth.discover, { params: { site } });
  }

  /**
   * Authenticates a user with username and password.
   *
   * @param site Target Moodle site URL.
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @returns Observable emitting the authenticated user.
   */
  login(site: string, username: string, password: string): Observable<User> {
    return this.http.post<User>(
      env.endpoints.auth.login,
      new HttpParams({ fromObject: { site, username, password } }),
    );
  }

  /**
   * Authenticates a user with an SSO token.
   *
   * @param token Encoded primary SSO token received from the deep link.
   * @returns Observable emitting the authenticated user.
   */
  loginSso(token: string): Observable<User> {
    return this.http.post<User>(
      env.endpoints.auth.loginSso,
      new HttpParams({ fromObject: { token } }),
    );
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
