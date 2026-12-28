/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse, HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject, isDevMode } from '@angular/core';
import { AppError } from '@core/interceptors/app-error';
import { SessionStore } from '@core/stores/session.store';
import { useSnack } from '@shared/composables/snack';
import { catchError, EMPTY, throwError } from 'rxjs';

/**
 * Localized notification shown when an authenticated session expires.
 */
const ERR_SESSION_EXPIRED = $localize`:@@core.sessionExpired:Session expired`;

/**
 * Innermost HTTP interceptor that normalizes {@link HttpErrorResponse} failures into
 * {@link AppError} instances and clears expired authenticated sessions on `401 Unauthorized`.
 *
 * Platform-specific handling for unreachable backend services is delegated to the
 * active {@link PlatformService.interceptors}.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in the HTTP interceptor chain.
 * @returns Observable stream of HTTP events mapping HTTP failures to {@link AppError}.
 */
export const appErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  const snack = useSnack();

  return next(req).pipe(
    catchError((error: unknown) => {
      if (isDevMode()) {
        console.debug(error);
      }

      return throwError(() => (error instanceof HttpErrorResponse ? new AppError(error) : error));
    }),
    catchError((error: unknown) => {
      if (
        error instanceof AppError &&
        error.status === HttpStatusCode.Unauthorized &&
        session.isAuthenticated()
      ) {
        session.clear();
        snack(ERR_SESSION_EXPIRED);
        return EMPTY;
      }

      return throwError(() => error);
    }),
  );
};
