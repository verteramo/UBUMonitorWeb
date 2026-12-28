/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.PluginfileClient
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import java.net.URI

/**
 * Service for proxying authenticated and public binary media assets from Moodle.
 *
 * @property pluginfileClient HTTP client for downloading binary assets from Moodle.
 *
 * @see ResourceController
 * @see PrivateFileService
 * @see PluginfileClient
 */
@Service
@Loggable
@ImportHttpServices(PluginfileClient::class)
class ResourceService(
  private val pluginfileClient: PluginfileClient,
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
}
