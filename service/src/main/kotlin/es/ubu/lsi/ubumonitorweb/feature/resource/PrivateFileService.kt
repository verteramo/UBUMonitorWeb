/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreFilesClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreUserClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.UploadClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleDraft
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import org.springframework.core.io.ByteArrayResource
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.readValue

/**
 * Service for managing files stored in the authenticated user's Moodle Private files area.
 *
 * @param coreFilesClient HTTP client for querying file area metadata in Moodle.
 * @param uploadClient HTTP client for uploading draft files to Moodle.
 * @param coreUserClient HTTP client for moving draft files into the user's private files area.
 * @param resourceService service for downloading authenticated binary resources via `pluginfile.php`.
 * @param resourceResolver component for extracting normalized paths from Moodle `pluginfile.php` URLs.
 * @param mapper JSON mapper used to deserialize draft upload responses.
 *
 * @see ResourceService
 * @see ResourceResolver
 * @see CoreFilesClient
 * @see UploadClient
 * @see CoreUserClient
 */
@Service
@Loggable
@ImportHttpServices(
  CoreFilesClient::class,
  UploadClient::class,
  CoreUserClient::class,
)
class PrivateFileService(
  private val coreFilesClient: CoreFilesClient,
  private val uploadClient: UploadClient,
  private val coreUserClient: CoreUserClient,
  private val resourceService: ResourceService,
  private val resourceResolver: ResourceResolver,
  private val mapper: JsonMapper,
) {
  companion object {
    private const val AUTO_CONTEXT_ID = -1
    private const val PRIVATE_ITEM_ID = 0
    private const val USER_CONTEXT_LEVEL = "user"
    private const val USER_COMPONENT = "user"
    private const val PRIVATE_FILE_AREA = "private"
    private val REQUIRED_FUNCTIONS =
      setOf(
        "core_files_get_files",
        "core_user_add_user_private_files",
      )
  }

  /**
   * Checks whether the Moodle site and authenticated user allow managing Private files.
   *
   * @param siteInfo site and user capability metadata from `core_webservice_get_site_info`.
   * @return `true` when the user can manage own files and the required web service functions are enabled.
   */
  fun isAvailable(siteInfo: MoodleSiteInfo): Boolean =
    siteInfo.usercanmanageownfiles == true && siteInfo.functions
      ?.mapTo(hashSetOf()) { it.name }
      ?.containsAll(REQUIRED_FUNCTIONS) == true

  /**
   * Reads a file from the user's Moodle Private files area.
   *
   * @param token Moodle web service token.
   * @param userId Moodle user identifier.
   * @param filename exact target file name to locate.
   * @param filepath directory path within the Private files area (defaults to `"/"`).
   * @return raw file bytes, or `null` only when no matching file exists.
   * @throws IllegalStateException if the file exists in metadata but its path cannot be resolved or downloaded.
   */
  fun read(
    token: String,
    userId: Int,
    filename: String,
    filepath: String = "/",
  ): ByteArray? =
    coreFilesClient
      .getFiles(
        wstoken = token,
        instanceid = userId,
        contextid = AUTO_CONTEXT_ID,
        itemid = PRIVATE_ITEM_ID,
        contextlevel = USER_CONTEXT_LEVEL,
        component = USER_COMPONENT,
        filearea = PRIVATE_FILE_AREA,
        filepath = filepath,
        filename = filename,
      ).files
      .firstOrNull { it.filename == filename }
      ?.let { existing ->
        resourceResolver
          .extractPrivatePath(existing.url)
          ?.let { path -> resourceService.getPrivateResource(token, path)?.second }
          ?: error("Cannot resolve or download private file '$filename'")
      }

  /**
   * Uploads raw bytes with the given [filename] to Moodle's draft area and moves the file
   * into the authenticated user's Private files area.
   *
   * @param token Moodle web service token.
   * @param filename target file name required by Moodle's `Content-Disposition` header.
   * @param content raw file bytes.
   * @return the resulting [MoodleDraft] containing the user's `contextid` and `itemid`.
   * @throws IllegalStateException if Moodle returns an empty response body.
   */
  fun upload(
    token: String,
    filename: String,
    content: ByteArray,
  ): MoodleDraft =
    object : ByteArrayResource(content) {
      override fun getFilename(): String = filename
    }.let { resource -> uploadClient.uploadDrafts(token, listOf(resource)) }
      .let { response ->
        response.body?.takeIf { it.isNotBlank() }
          ?: error("Empty response uploading '$filename' (status=${response.statusCode})")
      }.let { body -> mapper.readValue<List<MoodleDraft>>(body).first() }
      .also { draft -> coreUserClient.addUserPrivateFiles(token, draft.itemid) }
}
