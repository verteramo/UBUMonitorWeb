/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.core.text.ConversionExtensions.toZoneId
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser

/**
 * Pure mapping and normalization extensions for authentication DTOs.
 */
object AuthMappingExtensions {
  /**
   * Normalized lowercase email address of this Moodle user, or `null` if missing or blank.
   */
  val MoodleUser.normalizedEmail: String?
    get() = email?.lowercase()?.trim()?.takeIf { it.isNotEmpty() }

  /**
   * Computes a deterministic hex-encoded SHA-256 identifier from normalized [email],
   * falling back to `siteUrl|userId` when [email] is blank or null.
   *
   * @param email normalized user email address, if available.
   * @param siteUrl base URL of the Moodle site.
   * @param userId numeric Moodle user identifier.
   * @return hex-encoded SHA-256 canonical user identifier.
   */
  fun computeUid(
    email: String?,
    siteUrl: String,
    userId: Int,
  ): String = (email ?: "$siteUrl|$userId").sha256().hexString

  /**
   * Computes the deterministic 64-character SHA-256 site identifier for [siteUrl] and [uid].
   *
   * @param siteUrl base URL of the Moodle site.
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @return deterministic SHA-256 hex digest identifying the site-scoped record.
   */
  fun computeSiteId(
    siteUrl: String,
    uid: String,
  ): String = "$siteUrl|$uid".sha256().hexString

  /**
   * Maps this site info payload alongside [uid], an optional [moodleUser] profile,
   * resolved [picture] URL, [siteTimezone], and [requiresPassphrase] into a domain [User].
   */
  fun MoodleSiteInfo.toUser(
    uid: String,
    moodleUser: MoodleUser?,
    picture: String?,
    siteTimezone: String?,
    requiresPassphrase: Boolean,
  ): User {
    val resolvedSiteTimezone = (siteTimezone ?: "UTC").toZoneId("UTC")
    return User(
      uid = uid,
      id = userid,
      email = moodleUser?.normalizedEmail,
      username = username,
      firstName = firstname,
      lastName = lastname,
      fullName = fullname,
      picture = picture,
      language = lang,
      timezone = moodleUser?.timezone?.toZoneId(resolvedSiteTimezone.id) ?: resolvedSiteTimezone,
      isAdmin = userissiteadmin == true,
      siteUrl = siteurl,
      siteName = sitename,
      siteVersion = version,
      siteRelease = release,
      siteTimezone = resolvedSiteTimezone,
      requiresPassphrase = requiresPassphrase,
    )
  }
}
