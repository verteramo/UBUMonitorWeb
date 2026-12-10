/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpStatusCode } from '@angular/common/http';
import { AppError } from '@core/interceptors/app-error';
import { Observable, of, OperatorFunction, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

/**
 * RxJS operator that catches {@link AppError} instances matching the specified HTTP status
 * and emits a fallback value instead of propagating the error.
 *
 * @template T Type of values emitted by the source observable.
 * @template R Type of the fallback value emitted on a matching error.
 * @param status HTTP status code that triggers the fallback emission.
 * @param value Fallback value emitted when the error status matches {@link status}.
 * @returns Operator function emitting either the source values or {@link value}.
 */
export function defaultIfStatus<T, R>(
  status: HttpStatusCode,
  value: R,
): OperatorFunction<T, T | R> {
  return (source: Observable<T>) =>
    source.pipe(
      catchError((error: unknown) => {
        if (error instanceof AppError && error.status === status) {
          return of(value);
        }

        return throwError(() => error);
      }),
    );
}
