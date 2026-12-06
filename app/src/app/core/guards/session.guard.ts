/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';

/**
 * Route guard redirecting navigation to the expected session route (login, course selection,
 * or dashboard) based on authentication and selected course state.
 *
 * Allows access to `/login` when an incoming SSO callback parameter is present so active
 * sessions can be replaced seamlessly.
 *
 * @param route Activated route snapshot being evaluated.
 * @param state Router state snapshot containing the target URL.
 * @returns `true` if the target URL matches the expected session location, or a redirect `UrlTree`.
 */
export const sessionGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const session = inject(SessionStore);

  if (state.url.startsWith('/login') && route.queryParamMap.has(env.project.callbackParam)) {
    return true;
  }

  const location = session.location();

  if (!state.url.startsWith(location)) {
    return router.createUrlTree([location]);
  }

  return true;
};
