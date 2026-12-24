/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.core.system.SystemProperties
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.net.URI

/**
 * REST controller for serving binary media and static resources proxied from Moodle.
 *
 * Applies browser/WebView caching directives configured via [SystemProperties.httpCache]
 * while preserving the upstream resource media type.
 *
 * @property resourceService service for retrieving binary resources and resolving content types.
 * @property systemProperties system configuration properties providing client cache directives.
 *
 * @see ResourceService
 * @see SystemProperties
 */
@RestController
@RequestMapping("/resources")
class ResourceController(
  private val resourceService: ResourceService,
  private val systemProperties: SystemProperties,
) {
  private val Pair<MediaType, ByteArray>.response: ResponseEntity<ByteArray>
    get() =
      ResponseEntity
        .ok()
        .contentType(first)
        .cacheControl(systemProperties.httpCache.toCacheControl())
        .body(second)

  /**
   * Retrieves an authenticated proxied Moodle resource using the active user session.
   *
   * @param path relative resource path after `pluginfile.php` (with leading slash).
   * @return [ResponseEntity] containing resource bytes, resolved content type, and cache headers,
   * or `404 Not Found` when the resource is unavailable.
   */
  @GetMapping("/private")
  fun getPrivateResource(
    @RequestParam path: String,
  ): ResponseEntity<ByteArray> = resourceService.getPrivateResource(path)?.response ?: ResponseEntity.notFound().build()

  /**
   * Retrieves a public proxied Moodle resource directly from [uri] without requiring
   * an authenticated session.
   *
   * @param uri full target URI of the public Moodle asset.
   * @return [ResponseEntity] containing resource bytes, resolved content type, and cache headers,
   * or `404 Not Found` when the resource is unavailable.
   */
  @GetMapping("/public")
  fun getPublicResource(
    @RequestParam uri: URI,
  ): ResponseEntity<ByteArray> = resourceService.getPublicResource(uri)?.response ?: ResponseEntity.notFound().build()
}
