/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.resource

import org.springframework.http.CacheControl
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.concurrent.TimeUnit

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
   * Retrieves a user's profile picture in PNG format at the requested size variant,
   * instructing the client browser to cache the response privately for 1 hour.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return [ResponseEntity] containing raw PNG image bytes and private cache headers.
   */
  @GetMapping("/user-icon/{id}/{size:f1|f2|f3}", produces = [MediaType.IMAGE_PNG_VALUE])
  fun getUserIcon(
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ResponseEntity<ByteArray> =
    ResponseEntity
      .ok()
      .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
      .body(resourceService.getUserIcon(id, size))
}
