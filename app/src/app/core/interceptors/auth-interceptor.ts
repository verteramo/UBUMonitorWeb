/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { AuthToken } from '@core/services/auth.service';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { catchError, EMPTY } from 'rxjs';

/**
 * HTTP interceptor performing pre- and post-processing for authentication requests.
 *
 * - **Pre-processing:** Attaches Moodle site URL to configured request header
 *   (`env.siteHeader`) whenever provided in request context via {@link AuthToken}.
 * - **Post-processing:** Detects `401 Unauthorized` responses occurring in absence of
 *   {@link AuthToken}, indicating expired Moodle token or backend session cookie.
 *   In this scenario, session state is cleared, localized expiration notice is
 *   displayed, and error stream completes cleanly with {@link EMPTY}.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in HTTP interceptor chain.
 * @returns Observable of HTTP event stream.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionStore);
  const token = req.context.get(AuthToken);
  const snack = useSnack();

  const request = token ? req.clone({ setHeaders: { [env.siteHeader]: token } }) : req;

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
