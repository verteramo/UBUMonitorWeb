/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import org.springframework.stereotype.Component
import shared.ProjectMetadata

/**
 * Component for rewriting external Moodle `pluginfile.php` asset URLs into internal
 * proxied endpoints handled by [ResourceController].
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
   * Rewrites a Moodle `pluginfile.php` [rawUrl] into an internal `/resources/...` endpoint
   * prefixed with [ProjectMetadata.serviceBaseUrl], stripping query parameters, or returns `null`
   * if blank or not a `pluginfile.php` URL.
   *
   * @param rawUrl raw external Moodle asset URL.
   * @return resolved internal service URL, or `null` if unavailable.
   */
  fun resolve(rawUrl: String?): String? =
    rawUrl
      ?.takeIf { it.isNotBlank() }
      ?.substringBefore('?')
      ?.substringAfter("/pluginfile.php/", "")
      ?.takeIf { it.isNotBlank() }
      ?.let { path -> "${metadata.serviceBaseUrl}/resources/$path" }
}
