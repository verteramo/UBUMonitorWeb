/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { SiteToken } from '@core/services/auth.service';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { catchError, EMPTY } from 'rxjs';

/**
 * HTTP interceptor handling authentication headers and session expiration.
 *
 * - **Request:** Attaches the Moodle site URL (`env.serviceSiteHeader`) when {@link SiteToken} is present in context.
 * - **Response:** Clears session state, notifies the user, and completes with {@link EMPTY} on unauthenticated `401` errors.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in the HTTP interceptor chain.
 * @returns Observable stream of HTTP events.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  const token = req.context.get(SiteToken);
  const snack = useSnack();

  const request = token ? req.clone({ setHeaders: { [env.serviceSiteHeader]: token } }) : req;

  return next(request).pipe(
    catchError((error: AppError) => {
      if (!token && error.status === HttpStatusCode.Unauthorized) {
        session.clear();
        snack($localize`Session expired`);

        return EMPTY;
      }

      throw error;
    }),
  );
};
