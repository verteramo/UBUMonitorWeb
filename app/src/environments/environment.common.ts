/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import metadata from './metadata.json';

const serviceBaseUrl = metadata.serviceBaseUrl;

/**
 * Shared environment properties for both development and production builds.
 */
export const environment = {
  serviceBaseUrl,
  pwaScheme: metadata.pwaScheme,
  desktopScheme: metadata.desktopScheme,
  callbackEvent: metadata.callbackEvent,
  callbackComponent: metadata.callbackComponent,
  callbackParam: metadata.callbackParam,
  serviceSiteHeader: metadata.serviceSiteHeader,
  endpoints: {
    auth: {
      login: `${serviceBaseUrl}/auth/login`,
      loginSso: `${serviceBaseUrl}/auth/login-sso`,
      logout: `${serviceBaseUrl}/auth/logout`,
      discover: `${serviceBaseUrl}/auth/discover`,
    },
    session: {
      user: `${serviceBaseUrl}/session/user`,
      storage: `${serviceBaseUrl}/session/storage`,
    },
    system: {
      settings: `${serviceBaseUrl}/system/settings`,
    },
    courses: `${serviceBaseUrl}/courses`,
  },
};