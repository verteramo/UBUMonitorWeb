/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import org.springframework.http.CacheControl
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.http.server.PathContainer
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.util.pattern.PathPatternParser
import java.util.concurrent.TimeUnit

/**
 * REST controller for serving binary media and static resources proxied from Moodle.
 *
 * Restricts access to allowed `pluginfile.php` path patterns and applies private browser
 * caching directives while preserving the upstream resource media type.
 *
 * @property resourceService service for retrieving binary resources and resolving content types.
 *
 * @see ResourceService
 */
@RestController
@RequestMapping("/resources")
class ResourceController(
  private val resourceService: ResourceService,
) {
  companion object {
    private val PATTERNS =
      listOf(
        "/{id:\\d+}/user/**",
        "/{id:\\d+}/course/**",
        "/{id:\\d+}/badges/**",
      ).map(PathPatternParser.defaultInstance::parse)
  }

  /**
   * Retrieves a proxied Moodle resource matching one of the allowed `pluginfile.php` path patterns,
   * instructing the client browser to cache the response privately for 1 hour.
   *
   * @param path relative resource path after `/resources/` (without leading slash).
   * @return [ResponseEntity] containing resource bytes, resolved content type, and private cache headers.
   */
  @GetMapping("{*path}")
  fun getResource(
    @PathVariable path: String,
  ): ResponseEntity<ByteArray> =
    PathContainer
      .parsePath(path)
      .takeIf { container -> PATTERNS.any { it.matches(container) } }
      ?.let { resourceService.getResource(path) }
      ?.let { (body, contentType) ->
        body?.takeIf { it.isNotEmpty() }?.let {
          ResponseEntity
            .ok()
            .contentType(contentType ?: MediaType.APPLICATION_OCTET_STREAM)
            .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
            .body(it)
        }
      } ?: ResponseEntity.notFound().build()
}
