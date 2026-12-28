/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.client.resolver.PhpMultipart
import org.springframework.core.io.Resource
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for uploading draft files to Moodle's `/webservice/upload.php` endpoint.
 */
interface UploadClient {
  /**
   * Uploads one or more files into the authenticated user's draft area.
   *
   * Returns the raw [ResponseEntity] so callers can inspect status codes, headers, and body
   * before deserializing the JSON list of uploaded draft entries.
   *
   * @param token Moodle web service token.
   * @param files collection of multipart [Resource] instances to upload (each must expose a filename).
   * @return HTTP response containing the raw JSON payload returned by Moodle.
   */
  @PostExchange
  @ClientProfile("bootstrap-upload-client")
  fun uploadDrafts(
    @RequestParam token: String,
    @PhpMultipart("file") files: Collection<Resource>,
  ): ResponseEntity<String>
}
