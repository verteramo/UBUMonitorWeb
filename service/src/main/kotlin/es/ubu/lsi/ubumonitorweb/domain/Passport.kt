/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.md5
import java.util.UUID

/**
 * Domain model representing an SSO login passport used to verify authentication requests.
 *
 * During the mobile SSO launch flow, [Moodle](https://github.com/moodle/moodle/blob/main/public/admin/tool/mobile/launch.php#L102)
 * constructs the callback payload by computing the MD5 hash of the concatenated site URL and passport:
 *
 * ```php
 * $siteid = md5($CFG->wwwroot.$passport);
 * ```
 *
 * @property site target Moodle site URL associated with the authentication request.
 * @property uuid unique identifier appended to the URL before computing the signature.
 *
 * @see UUID
 * @see es.ubu.lsi.ubumonitorweb.core.security.SiteService
 * @see es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions
 */
data class Passport(
  val site: String,
  val uuid: String = UUID.randomUUID().toString(),
) {
  /**
   * Lowercase hexadecimal MD5 digest of the concatenated [site] and [uuid].
   */
  val signature: String = (site + uuid).md5().hexString
}
