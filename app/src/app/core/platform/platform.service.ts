/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, Provider, makeEnvironmentProviders } from '@angular/core';
import { Params } from '@angular/router';
import { environment as env } from '@env/environment';
import { EMPTY, Observable, filter, map } from 'rxjs';

/**
 * Platform runtime abstraction decoupling application domain logic from the
 * underlying host environment (standard Web/PWA browser vs. Tauri desktop shell).
 */
export abstract class PlatformService {
  /**
   * URL scheme used for external authentication callbacks (e.g., `https` or `umw`).
   */
  abstract readonly callbackScheme: string;

  /**
   * Platform-specific HTTP interceptors prepended to the application HTTP pipeline.
   */
  get interceptors(): HttpInterceptorFn[] {
    return [];
  }

  /**
   * Platform-specific Angular providers and initializers registered at bootstrap.
   */
  get providers(): Array<Provider | EnvironmentProviders> {
    return [];
  }

  /**
   * Packages this platform instance and all its declared providers into
   * Angular {@link EnvironmentProviders} for application bootstrap.
   */
  asEnvironmentProviders(): EnvironmentProviders {
    return makeEnvironmentProviders([
      { provide: PlatformService, useValue: this },
      ...this.providers,
    ]);
  }

  /**
   * Opens an external URL in the system browser (desktop) or current window (web).
   *
   * @param url Target external URL.
   */
  abstract openExternalUrl(url: string): Promise<void>;

  /**
   * Emits incoming SSO callback links from route query parameters and/or
   * native deep-link events supported by the active platform.
   *
   * @param queryParams$ Route query parameters stream to observe.
   * @returns Observable stream of callback URL strings.
   */
  ssoCallbackLinks$(queryParams$: Observable<Params> = EMPTY): Observable<string> {
    return queryParams$.pipe(
      map((params) => params[env.callbackParam]),
      filter((link): link is string => typeof link === 'string' && link.length > 0),
    );
  }
}
