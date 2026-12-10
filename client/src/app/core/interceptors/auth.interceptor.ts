/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { catchError, EMPTY } from 'rxjs';

/**
 * HTTP interceptor handling session expiration on unauthorized responses.
 *
 * - **Response:** Clears session state, notifies the user, and completes with {@link EMPTY}
 *   on `401` errors outside the login endpoint.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in the HTTP interceptor chain.
 * @returns Observable stream of HTTP events.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  const snack = useSnack();
  const isLoginRequest = req.url.endsWith(env.endpoints.auth.login);

  return next(req).pipe(
    catchError((error: AppError) => {
      if (!isLoginRequest && error.status === HttpStatusCode.Unauthorized) {
        session.clear();
        snack($localize`Session expired`);

        return EMPTY;
      }

      throw error;
    }),
  );
};
