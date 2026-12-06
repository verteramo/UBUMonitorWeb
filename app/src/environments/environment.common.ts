/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import project from '@root/project.json';

const serviceBaseUrl = project.serviceBaseUrl;

/**
 * Shared environment properties for both development and production builds.
 */
export const environment = {
  project,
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
    badges: `${serviceBaseUrl}/badges`,
  },
};
