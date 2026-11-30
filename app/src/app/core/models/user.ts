/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Authenticated Moodle user and active site session context.
 */
export type User = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  picture: string | null;
  language: string;
  timezone: string;
  isAdmin: boolean;
  siteUrl: string;
  siteName: string;
  siteVersion: string | null;
  siteRelease: string | null;
  siteTimezone: string;
  preferences: Record<string, any>;
};
