/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceService
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreFilesClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import java.security.SecureRandom
import kotlin.io.encoding.Base64

/**
 * Resolves or initializes the user's snapshot encryption secret stored in Moodle Private files.
 *
 * @param coreFilesClient HTTP client for querying user private files metadata in Moodle.
 * @param resourceService service for downloading and uploading user private files.
 * @param resourceResolver component for extracting normalized paths from Moodle `pluginfile.php` URLs.
 */
@Service
@Loggable
@ImportHttpServices(CoreFilesClient::class)
class SecretService(
  private val coreFilesClient: CoreFilesClient,
  private val resourceService: ResourceService,
  private val resourceResolver: ResourceResolver,
) {
  companion object {
    private const val SECRET_FILENAME = ".ubumonitorweb.secret"
    private const val SECRET_SIZE_BYTES = 32
    private val REQUIRED_FUNCTIONS =
      setOf(
        "core_files_get_files",
        "core_user_add_user_private_files",
      )
  }

  private val random = SecureRandom()

  /**
   * Checks whether the Moodle site and authenticated user allow storing secrets in Private files.
   */
  private fun MoodleSiteInfo.canUseMoodleVault(): Boolean =
    usercanmanageownfiles == true && functions?.mapTo(hashSetOf()) { it.name }?.containsAll(REQUIRED_FUNCTIONS) == true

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
  ): String? {
    if (!siteInfo.canUseMoodleVault()) {
      return null
    }

    return runCatching {
      val existing =
        coreFilesClient
          .getFiles(
            wstoken = token,
            instanceid = siteInfo.userid,
            filename = SECRET_FILENAME,
          ).files
          .firstOrNull { it.filename == SECRET_FILENAME }

      if (existing != null) {
        resourceResolver
          .extractPrivatePath(existing.url)
          ?.let { resourceService.getPrivateResource(token, it) }
          ?.second
          ?.let(Base64::encode)
      } else {
        val bytes = ByteArray(SECRET_SIZE_BYTES).also(random::nextBytes)
        resourceService.uploadPrivateFile(token, SECRET_FILENAME, bytes)
        Base64.encode(bytes)
      }
    }.getOrNull()
  }
}
