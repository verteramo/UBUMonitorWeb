/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { EMPTY, Observable, catchError, filter, fromEvent, map, throwError } from 'rxjs';
import { PlatformService } from './platform.service';

/**
 * Custom query parameter carrying incoming Web Protocol Handler deep-link URIs.
 */
const WEB_PROTOCOL_PARAM = 'deep-link';

/**
 * Custom web protocol scheme prefix registered in `manifest.webmanifest`.
 */
const WEB_PROTOCOL_SCHEME = `web+${env.project.scheme}`;

/**
 * Localized notification shown when the remote backend service cannot be reached.
 */
const ERR_SERVER_UNREACHABLE = $localize`Backend service is unavailable. Please reload the page.`;

/**
 * Progressive Web App (browser) runtime implementation.
 *
 * Uses relative same-origin API requests, standard browser tabs/navigation for external links,
 * snackbar notifications on backend unavailability, and Web Protocol Handler URL query parameters
 * for deep-link callbacks.
 */
export class PwaPlatformService extends PlatformService {
  /**
   * Custom web protocol scheme registered in `manifest.webmanifest`.
   */
  readonly scheme = WEB_PROTOCOL_SCHEME;

  /**
   * Provides an HTTP interceptor that clears active session state and notifies the user
   * when the remote backend service is unreachable.
   */
  override get interceptors(): HttpInterceptorFn[] {
    const handleServerUnreachable: HttpInterceptorFn = (req, next) => {
      const session = inject(SessionStore);
      const snack = useSnack();

      return next(req).pipe(
        catchError((error: unknown) => {
          if (error instanceof AppError && error.isServerUnreachable) {
            if (session.isAuthenticated()) {
              session.clear();
            }
            snack(ERR_SERVER_UNREACHABLE);
            return EMPTY;
          }

          return throwError(() => error);
        }),
      );
    };

    return [handleServerUnreachable];
  }

  /**
   * Opens [url] in a new browser tab with `noopener,noreferrer` isolation.
   *
   * @param url Target external URL to open.
   */
  async openExternalUrl(url: string): Promise<void> {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /**
   * Reads initial and `popstate`-triggered custom protocol URLs passed via the
   * `?deep-link=` query parameter registered in `manifest.webmanifest` (supporting both
   * standard search queries and hash-based routes).
   *
   * @returns Observable stream of raw callback URIs.
   */
  protected override incomingLinks$(): Observable<string> {
    const extractFromLocation = (): string | null => {
      const searchParams = new URLSearchParams(window.location.search);
      const fromSearch = searchParams.get(WEB_PROTOCOL_PARAM);
      if (fromSearch) {
        searchParams.delete(WEB_PROTOCOL_PARAM);
        const cleanSearch = searchParams.toString();
        const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', cleanUrl);
        return fromSearch;
      }

      const hash = window.location.hash;
      const queryIndex = hash.indexOf('?');
      if (queryIndex === -1) return null;

      const hashPath = hash.slice(0, queryIndex);
      const hashParams = new URLSearchParams(hash.slice(queryIndex + 1));
      const fromHash = hashParams.get(WEB_PROTOCOL_PARAM);
      if (!fromHash) return null;

      hashParams.delete(WEB_PROTOCOL_PARAM);
      const cleanHashQuery = hashParams.toString();
      const cleanHash = `${hashPath}${cleanHashQuery ? `?${cleanHashQuery}` : ''}`;
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${cleanHash}`,
      );

      return fromHash;
    };

    return new Observable<string | null>((subscriber) => {
      subscriber.next(extractFromLocation());

      const sub = fromEvent(window, 'popstate')
        .pipe(map(() => extractFromLocation()))
        .subscribe(subscriber);

      return () => sub.unsubscribe();
    }).pipe(filter((link): link is string => link !== null));
  }
}
