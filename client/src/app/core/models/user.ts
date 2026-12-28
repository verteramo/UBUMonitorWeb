/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Authenticated Moodle user and active site session context.
 */
export type User = {
  id: number;
  email: string | null;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  picture: string | null;
  language: string;
  timezone: string;
  isAdmin: boolean;
  requiresPassphrase: boolean;
  siteUrl: string;
  siteName: string;
  siteVersion: string | null;
  siteRelease: string | null;
  siteTimezone: string;
};
