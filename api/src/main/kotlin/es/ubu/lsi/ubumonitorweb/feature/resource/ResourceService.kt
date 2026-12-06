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
 * Service responsible for retrieving binary media resources from Moodle along with
 * their upstream response [MediaType].
 *
 * @property resourceClient HTTP client for fetching binary files from Moodle.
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
   * Retrieves a user's profile picture and its upstream response content type.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return pair containing the image bytes (or `null` if empty) and the upstream [MediaType].
   */
  fun getUserPicture(
    id: Int,
    size: String,
  ): Pair<ByteArray?, MediaType?> =
    resourceClient.getUserPicture(id, size).let { Pair(it.body, it.headers.contentType) }

  /**
   * Retrieves a course overview image and its upstream response content type.
   *
   * @param id Moodle context or course identifier.
   * @param file file name within the `overviewfiles` area.
   * @return pair containing the image bytes (or `null` if empty) and the upstream [MediaType].
   */
  fun getCoursePicture(
    id: Int,
    file: String,
  ): Pair<ByteArray?, MediaType?> =
    resourceClient.getCoursePicture(id, file).let { Pair(it.body, it.headers.contentType) }

  /**
   * Retrieves a course badge image and its upstream response content type.
   *
   * @param courseId Moodle course or context identifier associated with the badge.
   * @param id Moodle badge identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return pair containing the image bytes (or `null` if empty) and the upstream [MediaType].
   */
  fun getBadgePicture(
    courseId: Int,
    id: Int,
    size: String,
  ): Pair<ByteArray?, MediaType?> =
    resourceClient.getBadgePicture(courseId, id, size).let { Pair(it.body, it.headers.contentType) }
}
