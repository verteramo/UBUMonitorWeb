/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpErrorResponse } from '@angular/common/http';

/**
 * Fallback error message used when underlying error cause cannot be determined.
 */
const MESSAGE_FALLBACK = $localize`Unknown error`;

/**
 * Map of normalized, localized error messages keyed by HTTP status code.
 */
const MESSAGES: Record<number, string> = {
  401: $localize`Invalid credentials`,
  403: $localize`Access denied`,
  502: $localize`Server unreachable`,
};

/**
 * Application-level error class constructed from {@link HttpErrorResponse} and
 * extending {@link Error} to ensure compatibility with `rxResource`.
 *
 * When server is unreachable, `HttpErrorResponse` is instantiated with `status === 0`,
 * which is normalized internally as `502 Bad Gateway` error.
 *
 * Because backend conforms to RFC 7807 `ProblemDetail` specification, any custom backend
 * error description is extracted from `response.error.detail` when no status mapping applies.
 *
 * @see https://datatracker.ietf.org/doc/html/rfc7807/#section-3.1
 */
export class AppError extends Error {
  /**
   * HTTP status code returned by failed request (`0` if network error occurred).
   */
  public readonly status: number;

  /**
   * Request URL where HTTP error occurred, or `null` if unavailable.
   */
  public readonly url: string | null;

  /**
   * Creates {@link AppError} instance from Angular {@link HttpErrorResponse}.
   *
   * @param response HTTP error response to normalize.
   */
  constructor(response: HttpErrorResponse) {
    super(MESSAGES[response.status || 502] || response.error?.detail || MESSAGE_FALLBACK);
    this.status = response.status;
    this.url = response.url;
  }
}
