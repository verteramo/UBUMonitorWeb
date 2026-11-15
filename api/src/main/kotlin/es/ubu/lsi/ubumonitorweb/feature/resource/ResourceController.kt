/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import org.springframework.http.MediaType
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for serving binary media and static resources proxied from Moodle.
 *
 * @param resourceService service for fetching binary resources from Moodle.
 *
 * @see ResourceService
 */
@RestController
@RequestMapping("/api/resources")
class ResourceController(
  private val resourceService: ResourceService,
) {
  /**
   * Retrieves a user's profile picture in PNG format at the requested size variant.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return raw PNG image bytes.
   */
  @GetMapping("/user-icon/{id}/{size:f1|f2|f3}", produces = [MediaType.IMAGE_PNG_VALUE])
  fun getUserIcon(
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ByteArray = resourceService.getUserIcon(id, size)
}
