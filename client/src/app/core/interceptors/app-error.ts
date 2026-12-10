/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse } from '@angular/common/http';

/**
 * Fallback error message used when no specific error detail is available.
 */
const MESSAGE_FALLBACK = $localize`Unknown error`;

/**
 * Error message used when the local backend service cannot be reached
 * (`status === 0` or a proxy `502` lacking a backend `ProblemDetail` payload).
 */
const MESSAGE_BACKEND_UNREACHABLE = $localize`Application backend service is unavailable`;

/**
 * Normalized application error wrapping an {@link HttpErrorResponse} for `rxResource` compatibility.
 *
 * Extracts localized error descriptions from RFC 9457 `ProblemDetail` (`response.error.detail`),
 * falling back to {@link MESSAGE_BACKEND_UNREACHABLE} when the backend process is down.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc9457/#section-3.1
 */
export class AppError extends Error {
  /**
   * HTTP status code returned by the failed request (`0` on network failure).
   */
  public readonly status: number;

  /**
   * Request URL where the HTTP error occurred, or `null` if unavailable.
   */
  public readonly url: string | null;

  /**
   * Creates an {@link AppError} instance from an Angular {@link HttpErrorResponse}.
   *
   * @param response HTTP error response to normalize.
   */
  constructor(response: HttpErrorResponse) {
    const detail: string | undefined = response.error?.detail;
    const isBackendUnreachable = response.status === 0 || (response.status === 502 && !detail);

    super(isBackendUnreachable ? MESSAGE_BACKEND_UNREACHABLE : detail || MESSAGE_FALLBACK);
    this.status = response.status;
    this.url = response.url;
  }
}
