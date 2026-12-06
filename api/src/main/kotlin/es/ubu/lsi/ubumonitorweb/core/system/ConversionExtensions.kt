/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import java.time.ZoneId
import java.time.ZoneOffset

/**
 * Utility object for normalizing and converting raw external values into domain-compatible types.
 *
 * @see es.ubu.lsi.ubumonitorweb.feature.resource.ResourceController
 * @see es.ubu.lsi.ubumonitorweb.moodle.client.ResourceClient
 */
object ConversionExtensions {
  /**
   * Regular expression matching Moodle user avatar URLs to capture the user identifier and icon size.
   */
  private val userPicturePattern = Regex("""/(\d+)/user/icon/[^/]+/([^/?]+)""")

  private val coursePicturePattern = Regex("""/(\d+)/course/overviewfiles/([^/?]+)""")

  private val badgePicturePattern = Regex("""/(\d+)/badges/badgeimage/(\d+)/([^/?]+)""")

  /**
   * Internal API path for proxying this Moodle user avatar URL, or `null` if the receiver
   * is null, blank, or does not match Moodle's user icon URL structure.
   *
   * Moodle requires either an active session cookie or a web service token to download
   * protected user icons. Routing these URLs through an internal controller allows the
   * application to transparently inject the required authentication credentials before
   * fetching the resource from Moodle.
   */
  val String?.userPictureUrl: String?
    get() =
      this?.takeIf { it.isNotBlank() }?.let {
        userPicturePattern.find(it)?.destructured?.let { (id, size) ->
          "/api/resources/user-picture/$id/$size"
        }
      }

  val String?.coursePictureUrl: String?
    get() =
      this?.takeIf { it.isNotBlank() }?.let {
        coursePicturePattern.find(it)?.destructured?.let { (id, file) ->
          "/api/resources/course-picture/$id/$file"
        }
      }

  val String?.badgePictureUrl: String?
    get() =
      this?.takeIf { it.isNotBlank() }?.let {
        badgePicturePattern.find(it)?.destructured?.let { (courseId, id, size) ->
          "/api/resources/badge-picture/$courseId/$id/$size"
        }
      }

  /**
   * Converts this timezone string into a [ZoneId], falling back to [fallback] if blank,
   * unparseable, or set to Moodle's server-default sentinel (`"99"`).
   *
   * Supports standard IANA zone identifiers (e.g., `"Europe/Madrid"`) as well as numeric
   * UTC hour offsets (e.g., `"+1"`, `"-2"`).
   *
   * @receiver raw timezone identifier or numeric UTC offset string.
   * @param fallback default timezone identifier used when conversion fails or `"99"` is specified.
   * @return resolved [ZoneId] instance.
   */
  fun String?.toZoneId(fallback: String): ZoneId =
    takeIf { !isNullOrBlank() && this != "99" }?.let { raw ->
      runCatching { ZoneId.of(raw) }.getOrNull() ?: runCatching {
        ZoneId.ofOffset("UTC", ZoneOffset.ofTotalSeconds((raw.toDouble() * 3600).toInt()))
      }.getOrNull()
    } ?: ZoneId.of(fallback)
}
