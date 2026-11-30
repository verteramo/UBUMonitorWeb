/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject, LOCALE_ID } from '@angular/core';

/**
 * HTTP interceptor that attaches the active {@link LOCALE_ID} as the `Accept-Language` header
 * on every outgoing request.
 *
 * @param req Outgoing HTTP request to intercept.
 * @param next Next handler in the HTTP interceptor chain.
 * @returns Observable stream of HTTP events.
 */
export const localeInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'Accept-Language': inject(LOCALE_ID) } }));
