/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import java.time.ZoneId

/**
 * Domain model for representing an authenticated user and their target Moodle site context.
 *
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
 */
data class User(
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
) {
  /**
   * Canonical SHA-256 identifier derived from normalized email for cross-platform uniqueness,
   * falling back to `siteUrl + id` when Moodle omits the email address.
   */
  val uid: String
    get() = computeUid(email, siteUrl, id)

  companion object {
    /**
     * Computes a deterministic hex-encoded SHA-256 identifier for a user from their normalized
     * [email], falling back to [siteUrl] concatenated with [userId] when [email] is blank or null.
     *
     * @param email user email address, if available.
     * @param siteUrl base URL of the Moodle site.
     * @param userId numeric Moodle user identifier.
     * @return hex-encoded SHA-256 canonical user identifier.
     */
    fun computeUid(
      email: String?,
      siteUrl: String,
      userId: Int,
    ): String = (email?.trim()?.lowercase()?.takeIf { it.isNotBlank() } ?: "$siteUrl$userId").sha256().hexString
  }
}
