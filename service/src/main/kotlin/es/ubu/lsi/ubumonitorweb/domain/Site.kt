/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing the public authentication configuration of a Moodle site.
 *
 * @property name display name of the Moodle site.
 * @property logo URL of the site's compact logo image, or `null` if unavailable.
 * @property status effective authentication mode supported by the site.
 * @property loginUrl SSO launch URL populated with the generated [Passport.uuid] when SSO login is supported, or `null` otherwise.
 * @property logoutUrl URL used to terminate the user's browser session on the Moodle site.
 * @property loginInstructions custom authentication instructions displayed to users, or `null` if absent.
 * @property maintenanceMessage maintenance notice displayed when [status] is [SiteStatus.MAINTENANCE], or `null` otherwise.
 *
 * @see SiteStatus
 * @see Passport
 * @see es.ubu.lsi.ubumonitorweb.core.security.SiteService
 */
data class Site(
  val name: String,
  val logo: String?,
  val status: SiteStatus,
  val loginUrl: String?,
  val logoutUrl: String,
  val loginInstructions: String?,
  val maintenanceMessage: String?,
)
