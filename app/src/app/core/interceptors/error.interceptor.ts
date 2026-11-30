/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { isDevMode } from '@angular/core';
import { AppError } from '@core/interceptors/app-error';
import { catchError, throwError } from 'rxjs';

/**
 * Innermost HTTP interceptor that logs raw errors in development mode and maps
 * {@link HttpErrorResponse} failures into normalized {@link AppError} instances.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in the HTTP interceptor chain.
 * @returns Observable stream of HTTP events mapping HTTP failures to {@link AppError}.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (isDevMode()) {
        console.debug(error);
      }

      return throwError(() => (error instanceof HttpErrorResponse ? new AppError(error) : error));
    }),
  );
