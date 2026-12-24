/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreUserClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.PluginfileClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.UploadClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleDraft
import org.springframework.core.io.ByteArrayResource
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.readValue
import java.net.URI

/**
 * Service for proxying authenticated and public binary media assets from Moodle,
 * and uploading files to the user's private files area.
 *
 * @property pluginfileClient HTTP client for downloading binary assets from Moodle.
 * @property uploadClient HTTP client for uploading draft files to Moodle.
 * @property coreUserClient HTTP client for managing user private files in Moodle.
 *
 * @see ResourceController
 * @see PluginfileClient
 * @see UploadClient
 * @see CoreUserClient
 */
@Service
@Loggable(logArgs = true)
@ImportHttpServices(
  PluginfileClient::class,
  UploadClient::class,
  CoreUserClient::class,
)
class ResourceService(
  private val pluginfileClient: PluginfileClient,
  private val uploadClient: UploadClient,
  private val coreUserClient: CoreUserClient,
  private val mapper: JsonMapper,
) {
  private val ResponseEntity<ByteArray>.resource: Pair<MediaType, ByteArray>?
    get() =
      headers.contentType?.let { contentType ->
        body?.takeIf { it.isNotEmpty() }?.let { body ->
          Pair(contentType, body)
        }
      }

  /**
   * Downloads an authenticated binary resource located at [path] relative to Moodle's
   * `/webservice/pluginfile.php` endpoint using the active session credentials.
   *
   * @param path relative resource path after `pluginfile.php` (with leading slash).
   * @return pair of upstream [MediaType] content type and non-empty response bytes, or `null` if unavailable.
   */
  fun getPrivateResource(path: String): Pair<MediaType, ByteArray>? = pluginfileClient.getFile(path).resource

  /**
   * Downloads an authenticated binary resource located at [path] relative to Moodle's
   * `/webservice/pluginfile.php` endpoint using an explicit [token].
   *
   * @param token Moodle web service token.
   * @param path relative resource path after `pluginfile.php` (with leading slash).
   * @return pair of upstream [MediaType] content type and non-empty response bytes, or `null` if unavailable.
   */
  fun getPrivateResource(
    token: String,
    path: String,
  ): Pair<MediaType, ByteArray>? = pluginfileClient.getFile(token, path).resource

  /**
   * Downloads a public binary resource directly from [uri] without requiring an authenticated session.
   *
   * @param uri full target URI of the public Moodle asset.
   * @return pair of upstream [MediaType] content type and non-empty response bytes, or `null` if unavailable.
   */
  fun getPublicResource(uri: URI): Pair<MediaType, ByteArray>? = pluginfileClient.getFile(uri).resource

  /**
   * Uploads raw bytes with the given [filename] to Moodle's draft area and moves the file
   * to the authenticated user's private files area.
   *
   * @param token Moodle web service token.
   * @param filename target file name required by Moodle's `Content-Disposition` header.
   * @param content raw file bytes.
   * @return the resulting [MoodleDraft] containing the user's `contextid` and `itemid`.
   */
  fun uploadPrivateFile(
    token: String,
    filename: String,
    content: ByteArray,
  ): MoodleDraft =
    object : ByteArrayResource(content) {
      override fun getFilename(): String = filename
    }.let { resource ->
      uploadClient.uploadDrafts(token, listOf(resource)).let { response ->
        mapper.readValue<List<MoodleDraft>>(response).first()
      }
    }.also {
      coreUserClient.addUserPrivateFiles(token, it.itemid)
    }
}
