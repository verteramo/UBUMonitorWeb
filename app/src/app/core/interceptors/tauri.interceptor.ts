/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TauriService } from '@core/services/tauri.service';
import { environment as env } from '@env/environment';
import { from, switchMap } from 'rxjs';

/**
 * Rewrites relative API requests to the local sidecar origin when running inside
 * a packaged Tauri desktop shell; passes requests through untouched on web builds.
 */
export const tauriInterceptor: HttpInterceptorFn = (req, next) => {
  const tauriService = inject(TauriService);
  if (!tauriService.isTauri || !req.url.startsWith(env.serviceBaseUrl)) {
    return next(req);
  }

  return from(tauriService.resolveApiBaseUrl()).pipe(
    switchMap((baseUrl) =>
      next(
        req.clone({
          url: `${baseUrl}${req.url}`,
          withCredentials: true,
        }),
      ),
    ),
  );
};
