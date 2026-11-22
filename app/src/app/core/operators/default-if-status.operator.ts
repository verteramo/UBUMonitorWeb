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
 * RxJS operator that intercepts errors and emits a default fallback value
 * if error matches a specific HTTP status code.
 *
 * @template T Type of data emitted by source observable.
 * @template R Type of default fallback value returned when status matches.
 * @param status HTTP status code (`HttpStatusCode`) that triggers fallback value.
 * @param value Fallback value to emit if stream fails with expected status error.
 * @returns Operator function returning an observable that emits original data or default value on matching error.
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
