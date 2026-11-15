/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Enumeration for representing the authentication availability and supported login modes of a Moodle site.
 *
 * @see SiteConfig
 */
enum class LoginStatus {
  /**
   * Mobile web services are disabled on the site.
   */
  DISABLED,

  /**
   * The site is currently in maintenance mode.
   */
  MAINTENANCE,

  /**
   * Authentication requires standard username and password credentials.
   */
  CREDENTIALS,

  /**
   * Authentication requires Single Sign-On (SSO).
   */
  SSO,

  /**
   * Both standard credentials and SSO authentication methods are supported.
   */
  ALL,
}
