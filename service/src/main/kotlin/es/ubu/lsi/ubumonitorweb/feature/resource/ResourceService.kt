/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.moodle.client.ResourceClient
import org.springframework.http.MediaType
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for proxying binary media assets from Moodle's `pluginfile.php` endpoint.
 *
 * @property resourceClient HTTP client for downloading binary assets from Moodle.
 *
 * @see ResourceController
 * @see ResourceClient
 */
@Service
@Loggable
@ImportHttpServices(ResourceClient::class)
class ResourceService(
  private val resourceClient: ResourceClient,
) {
  /**
   * Downloads a binary resource located at [path] relative to Moodle's `pluginfile.php` endpoint.
   *
   * @param path relative resource path after `pluginfile.php` (with leading slash).
   * @return pair of raw response bytes and upstream [MediaType] content type, if available.
   */
  fun getResource(path: String): Pair<ByteArray?, MediaType?> =
    resourceClient.getResource(path).run { Pair(body, headers.contentType) }
}
