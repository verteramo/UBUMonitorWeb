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
 * Applies browser caching directives while preserving the upstream resource media type.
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
  private fun buildCachedResponse(resource: Pair<ByteArray?, MediaType?>): ResponseEntity<ByteArray> =
    resource.let { (body, contentType) ->
      body?.takeIf { it.isNotEmpty() }?.let {
        ResponseEntity
          .ok()
          .contentType(contentType ?: MediaType.APPLICATION_OCTET_STREAM)
          .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
          .body(body)
      } ?: ResponseEntity.notFound().build()
    }

  /**
   * Retrieves a user's profile picture at the requested size variant,
   * instructing the client browser to cache the response privately for 1 hour.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return [ResponseEntity] containing image bytes, resolved content type, and private cache headers.
   */
  @GetMapping("/user-picture/{id}/{size:f1|f2|f3}")
  fun getUserPicture(
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ResponseEntity<ByteArray> = buildCachedResponse(resourceService.getUserPicture(id, size))

  /**
   * Retrieves a course overview picture in its native format (e.g., PNG, JPEG, WebP),
   * instructing the client browser to cache the response privately for 1 hour.
   *
   * @param id Moodle context or course identifier.
   * @param file image file name.
   * @return [ResponseEntity] containing image bytes, resolved content type, and private cache headers.
   */
  @GetMapping("/course-picture/{id}/{file}")
  fun getCoursePicture(
    @PathVariable id: Int,
    @PathVariable file: String,
  ): ResponseEntity<ByteArray> = buildCachedResponse(resourceService.getCoursePicture(id, file))

  @GetMapping("/badge-picture/{courseId}/{id}/{size:f1|f2|f3}")
  fun getBadgePicture(
    @PathVariable courseId: Int,
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ResponseEntity<ByteArray> = buildCachedResponse(resourceService.getBadgePicture(courseId, id, size))
}
