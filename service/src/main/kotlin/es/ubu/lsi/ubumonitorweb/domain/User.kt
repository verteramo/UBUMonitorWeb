/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

import java.time.ZoneId

/**
 * Domain model for representing an authenticated user and their target Moodle site context.
 *
 * @property uid canonical SHA-256 user identifier.
 * @property id unique Moodle user identifier.
 * @property email user email address, or `null` if unavailable.
 * @property username user login name.
 * @property firstName user given name.
 * @property lastName user family name.
 * @property fullName user full display name.
 * @property picture URL of the user's profile picture, or `null` if unavailable.
 * @property language preferred language code configured by the user.
 * @property timezone resolved [ZoneId] of the user.
 * @property isAdmin whether the user holds site administrator privileges.
 * @property siteUrl base URL of the Moodle site.
 * @property siteName display name of the Moodle site.
 * @property siteVersion numeric version string of the Moodle instance, or `null` if unavailable.
 * @property siteRelease human-readable release string of the Moodle instance, or `null` if unavailable.
 * @property siteTimezone resolved default [ZoneId] configured on the Moodle server.
 * @property requiresPassphrase whether the user must provide a passphrase to manage snapshot encryption keys.
 */
data class User(
  val uid: String,
  val id: Int,
  val email: String?,
  val username: String,
  val firstName: String,
  val lastName: String,
  val fullName: String,
  val picture: String?,
  val language: String,
  val timezone: ZoneId,
  val isAdmin: Boolean,
  val siteUrl: String,
  val siteName: String,
  val siteVersion: String?,
  val siteRelease: String?,
  val siteTimezone: ZoneId,
  val requiresPassphrase: Boolean,
)
