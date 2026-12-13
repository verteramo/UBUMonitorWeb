/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { isDevMode } from '@angular/core';

/**
 * Normalized application error wrapping an {@link HttpErrorResponse} for `rxResource` compatibility.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc9457/#section-3.1
 */
export class AppError extends Error {
  override readonly name = 'AppError';

  /**
   * Request URL where the HTTP error occurred, or `null` if unavailable.
   */
  readonly url: string | null;

  /**
   * HTTP status code returned by the failed request (`0` on transport failure).
   */
  readonly status: number;

  /**
   * Whether the local backend service could not be reached (`status === 0` on direct connections,
   * or `502 Bad Gateway` with `error === null` emitted by the Angular dev-server proxy).
   */
  readonly isServerUnreachable: boolean;

  /**
   * Creates an {@link AppError} instance from an Angular {@link HttpErrorResponse}.
   *
   * @param cause Original HTTP error response attached as the error cause.
   */
  constructor(cause: HttpErrorResponse) {
    super(cause.error?.detail ?? cause.message, { cause });

    this.url = cause.url;
    this.status = cause.status;
    this.isServerUnreachable =
      cause.status === 0 ||
      (isDevMode() && !cause.error && cause.status === HttpStatusCode.BadGateway);
  }
}
