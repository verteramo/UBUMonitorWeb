/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import es.ubu.lsi.ubumonitorweb.moodle.client.ResourceClient
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for fetching binary media and static resources from Moodle.
 *
 * @param resourceClient HTTP client for Moodle resource endpoints.
 *
 * @see ResourceController
 * @see ResourceClient
 */
@Service
@ImportHttpServices(
  ResourceClient::class,
)
class ResourceService(
  private val resourceClient: ResourceClient,
) {
  /**
   * Fetches a user's profile picture bytes for the given [id] and [size] variant.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return raw image bytes.
   */
  fun getUserIcon(
    id: Int,
    size: String,
  ): ByteArray = resourceClient.getUserIcon(id, size)
}
