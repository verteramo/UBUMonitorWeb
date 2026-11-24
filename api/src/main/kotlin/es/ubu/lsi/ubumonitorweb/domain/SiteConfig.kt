/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing the public authentication configuration of a Moodle site.
 *
 * @property siteName display name of the Moodle site.
 * @property siteLogo URL of the site's compact logo image, or `null` if unavailable.
 * @property loginStatus effective authentication mode supported by the site.
 * @property loginUrl SSO launch URL populated with the generated [Passport.uuid] when SSO login is supported, or `null` otherwise.
 * @property loginInstructions custom authentication instructions displayed to users, or `null` if absent.
 * @property maintenanceMessage maintenance notice displayed when [loginStatus] is [LoginStatus.MAINTENANCE], or `null` otherwise.
 *
 * @see LoginStatus
 * @see Passport
 * @see es.ubu.lsi.ubumonitorweb.core.security.SiteService
 */
data class SiteConfig(
  val siteName: String,
  val siteLogo: String?,
  val loginStatus: LoginStatus,
  val loginUrl: String?,
  val loginInstructions: String?,
  val maintenanceMessage: String?,
  val logoutUrl: String,
)
