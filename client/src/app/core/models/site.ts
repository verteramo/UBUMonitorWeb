/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Authentication mode and availability state of a Moodle site.
 */
export type SiteStatus = 'DISABLED' | 'MAINTENANCE' | 'CREDENTIALS' | 'SSO' | 'ALL';

/**
 * Public site configuration retrieved during Moodle discovery.
 */
export type Site = {
  name: string;
  logo: string | null;
  status: SiteStatus;
  loginUrl: string | null;
  logoutUrl: string;
  loginInstructions: string | null;
  maintenanceMessage: string | null;
};
