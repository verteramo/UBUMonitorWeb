/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.service.annotation.GetExchange

/**
 * HTTP client for downloading binary media assets from Moodle's `/webservice/pluginfile.php` endpoint.
 */
@ClientProfile("pluginfile-client")
interface ResourceClient {
  /**
   * Downloads a user profile picture at the requested size variant.
   *
   * @param id Moodle user identifier.
   * @param size image size variant (`f1`, `f2`, or `f3`).
   * @return raw HTTP response containing the image bytes and upstream headers.
   */
  @GetExchange("/{id}/user/icon/{size}")
  fun getUserPicture(
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ResponseEntity<ByteArray>

  /**
   * Downloads a course overview image file.
   *
   * @param id Moodle context or course identifier.
   * @param file file name within the `overviewfiles` area.
   * @return raw HTTP response containing the file bytes and upstream headers.
   */
  @GetExchange("/{id}/course/overviewfiles/{file}")
  fun getCoursePicture(
    @PathVariable id: Int,
    @PathVariable file: String,
  ): ResponseEntity<ByteArray>

  /**
   * Downloads a course badge image at the requested size variant.
   *
   * @param courseId Moodle course identifier.
   * @param id badge identifier.
   * @param size image size variant.
   * @return raw HTTP response containing the image bytes and upstream headers.
   */
  @GetExchange("/{courseId}/badges/badgeimage/{id}/{size}")
  fun getBadgePicture(
    @PathVariable courseId: Int,
    @PathVariable id: Int,
    @PathVariable size: String,
  ): ResponseEntity<ByteArray>
}
