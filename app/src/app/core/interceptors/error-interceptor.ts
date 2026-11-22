/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { AppError } from '@core/interceptors/app-error';
import { catchError } from 'rxjs';

/**
 * HTTP interceptor positioned at innermost response boundary of interceptor chain.
 * Intercepts failed backend responses, logs raw error for debugging, and rethrows
 * normalized {@link AppError} instance for consistent application-wide error handling.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in HTTP interceptor chain.
 * @returns Observable of HTTP event stream that maps {@link HttpErrorResponse} errors to {@link AppError}.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((response: HttpErrorResponse) => {
      console.debug(response);
      throw new AppError(response);
    }),
  );
};
