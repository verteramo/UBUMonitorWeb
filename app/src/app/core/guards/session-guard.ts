/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore } from '@core/stores/session.store';

/**
 * Route guard that enforces application navigation flow by redirecting to
 * login screen, course selection page, or dashboard depending on whether a user
 * is authenticated and a course is currently selected.
 *
 * @param route Activated route snapshot associated with route being guarded.
 * @param state Router state snapshot containing target URL.
 * @returns `true` if requested URL matches expected session location, or a `UrlTree` redirecting to it.
 */
export const sessionGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const session = inject(SessionStore);
  const location = session.location();

  if (!state.url.startsWith(location)) {
    return router.createUrlTree([location]);
  }

  return true;
};
