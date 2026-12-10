/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import {
  EnvironmentProviders,
  Provider,
  inject,
  makeEnvironmentProviders,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router } from '@angular/router';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { getURIParam } from '@shared/utils/string.util';
import { EMPTY, Observable, distinctUntilChanged, filter, map, merge } from 'rxjs';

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
   * Pending single-use SSO token captured from a callback query parameter or native deep link.
   */
  private readonly _pendingSsoToken = signal<string | null>(null);

  /**
   * Read-only reactive signal exposing any pending SSO authentication token awaiting consumption.
   */
  readonly pendingSsoToken = this._pendingSsoToken.asReadonly();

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
   * Atomically reads and clears the pending SSO token so it cannot be re-consumed.
   *
   * @returns The pending SSO token string, or `null` if none is available.
   */
  consumePendingSsoToken(): string | null {
    const token = untracked(() => this._pendingSsoToken());
    if (token !== null) {
      this._pendingSsoToken.set(null);
    }
    return token;
  }

  /**
   * Registers root-level runtime hooks (such as global SSO callback capture
   * and platform-specific DOM listeners). Must be invoked within the root component's
   * injection context.
   */
  initialize(): void {
    const router = inject(Router);
    const sessionStore = inject(SessionStore);

    const routeQueryParams$ = router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => router.routerState.root.snapshot.queryParams),
    );

    this.ssoTokens$(routeQueryParams$)
      .pipe(takeUntilDestroyed())
      .subscribe((token) => {
        this._pendingSsoToken.set(token);

        if (!router.url.startsWith('/login')) {
          sessionStore.reset();
          void router.navigate(['/login'], { replaceUrl: true });
        } else if (router.routerState.root.snapshot.queryParamMap.has(env.project.callbackParam)) {
          void router.navigate([], {
            queryParams: { [env.project.callbackParam]: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        }
      });
  }

  /**
   * Opens an external URL in the system browser (desktop) or current window (web).
   *
   * @param url Target external URL.
   */
  abstract openExternalUrl(url: string): Promise<void>;

  /**
   * Emits raw SSO callback URLs from route query parameters and/or native deep-link events.
   *
   * @param queryParams$ Route query parameters stream to observe.
   * @returns Observable stream of raw callback URIs.
   */
  protected ssoCallbackLinks$(queryParams$: Observable<Params> = EMPTY): Observable<string> {
    return queryParams$.pipe(
      map((params) => params[env.project.callbackParam]),
      filter((link): link is string => typeof link === 'string' && link.length > 0),
    );
  }

  /**
   * Emits distinct, non-empty SSO authentication tokens extracted from incoming
   * callback query parameters or platform deep-link events.
   *
   * @param queryParams$ Optional route query parameters stream to observe alongside native events.
   * @returns Observable stream of extracted SSO token payloads.
   */
  ssoTokens$(queryParams$: Observable<Params> = EMPTY): Observable<string> {
    return merge(this.ssoCallbackLinks$(queryParams$)).pipe(
      map((link) => getURIParam(link, 'token')),
      filter((token): token is string => typeof token === 'string' && token.length > 0),
      distinctUntilChanged(),
    );
  }
}
