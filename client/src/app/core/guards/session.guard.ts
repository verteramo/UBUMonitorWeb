/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SettingsStore } from '@core/settings/settings.store';
import { SessionStore } from '@core/stores/session.store';
import { map } from 'rxjs';

/**
 * Route guard redirecting navigation to the expected session route (`/login`, `/course`,
 * or `/dashboard`) based on authentication and selected course state, ensuring active settings
 * and runtime `$localize` tables are synchronized before activating the target component.
 *
 * Allows access to `/login` when an incoming SSO callback parameter is present so active
 * sessions can be replaced seamlessly.
 *
 * @param route Activated route snapshot being evaluated.
 * @param state Router state snapshot containing the target URL.
 * @returns `true` once settings are ready, or a redirect `UrlTree`.
 */
export const sessionGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const session = inject(SessionStore);
  const settings = inject(SettingsStore);

  if (state.url.startsWith('/login') && route.queryParamMap.has('deep-link')) {
    return settings.whenReady().pipe(map(() => true));
  }

  const location = session.location();
  if (!state.url.startsWith(location)) {
    return router.createUrlTree([location]);
  }

  return settings.whenReady().pipe(map(() => true));
};
