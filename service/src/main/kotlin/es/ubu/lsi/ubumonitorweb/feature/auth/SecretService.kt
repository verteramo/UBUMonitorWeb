/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.feature.resource.PrivateFileService
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import org.springframework.stereotype.Service
import java.security.SecureRandom
import kotlin.io.encoding.Base64

/**
 * Resolves or initializes the user's snapshot encryption secret stored in Moodle Private files.
 *
 * @param privateFileService service for reading and uploading files in the user's Moodle Private files area.
 * @param authProperties configuration properties defining the secret file name and byte length.
 *
 * @see PrivateFileService
 * @see AuthProperties
 */
@Service
@Loggable
class SecretService(
  private val privateFileService: PrivateFileService,
  private val authProperties: AuthProperties,
) {
  private val random = SecureRandom()

  /**
   * Resolves the encryption secret for the given session.
   *
   * @param token Moodle web service token.
   * @param siteInfo site and user capability metadata from `core_webservice_get_site_info`.
   * @return Base64-encoded secret, or `null` when Moodle Private files cannot be used and a passphrase is required.
   */
  fun resolve(
    token: String,
    siteInfo: MoodleSiteInfo,
  ): String? =
    siteInfo.takeIf { privateFileService.isAvailable(it) }?.let { siteInfo ->
      runCatching {
        privateFileService.read(token, siteInfo.userid, authProperties.secret.filename)
          ?: ByteArray(authProperties.secret.size)
            .also { random.nextBytes(it) }
            .also { privateFileService.upload(token, authProperties.secret.filename, it) }
      }.map { Base64.encode(it) }.getOrNull()
    }
}
