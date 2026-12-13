/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.domain.ProjectMetadata
import org.springframework.stereotype.Component
import org.springframework.web.util.UriComponentsBuilder

/**
 * Component for rewriting external Moodle asset URLs into internal proxied endpoints
 * handled by [ResourceController].
 *
 * @param metadata centralized project metadata providing the configured service base URL path.
 *
 * @see ResourceController
 * @see ResourceService
 */
@Component
class ResourceResolver(
  private val metadata: ProjectMetadata,
) {
  /**
   * Rewrites an authenticated Moodle `pluginfile.php` [resourceUrl] into an internal
   * `/resources?path=/...` endpoint prefixed with [ProjectMetadata.serviceBaseUrl],
   * stripping query parameters, or returns `null` if blank or not a `pluginfile.php` URL.
   *
   * @param resourceUrl raw external Moodle asset URL.
   * @return resolved internal service URL, or `null` if unavailable.
   */
  fun resolvePrivate(resourceUrl: String?): String? =
    resourceUrl
      ?.takeIf { it.isNotBlank() }
      ?.substringBefore('?')
      ?.substringAfter("/pluginfile.php/", "")
      ?.takeIf { it.isNotBlank() }
      ?.let { path ->
        UriComponentsBuilder
          .fromPath("${metadata.serviceBaseUrl}/resources")
          .queryParam("path", "/$path")
          .build()
          .toUriString()
      }

  /**
   * Rewrites a public external asset [resourceUrl] into an internal `/resources/public?uri=...`
   * endpoint prefixed with [ProjectMetadata.serviceBaseUrl], or returns `null` if blank or null.
   *
   * @param resourceUrl raw external public asset URL.
   * @return resolved internal public proxy URL, or `null` if unavailable.
   */
  fun resolvePublic(resourceUrl: String?): String? =
    resourceUrl
      ?.takeIf { it.isNotBlank() }
      ?.let { url ->
        UriComponentsBuilder
          .fromPath("${metadata.serviceBaseUrl}/resources/public")
          .queryParam("uri", url)
          .encode()
          .toUriString()
      }
}
