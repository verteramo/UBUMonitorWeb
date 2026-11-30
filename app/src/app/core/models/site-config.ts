/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Authentication mode and availability state of a Moodle site.
 */
export type LoginStatus = 'DISABLED' | 'MAINTENANCE' | 'CREDENTIALS' | 'SSO' | 'ALL';

/**
 * Public site configuration retrieved during Moodle discovery.
 */
export type SiteConfig = {
  siteName: string;
  siteLogo: string | null;
  loginStatus: LoginStatus | null;
  loginUrl: string | null;
  loginInstructions: string | null;
  maintenanceMessage: string | null;
  logoutUrl: string;
};
