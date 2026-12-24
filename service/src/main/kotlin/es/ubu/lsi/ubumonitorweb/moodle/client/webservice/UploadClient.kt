/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.client.resolver.PhpMultipart
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleDraft
import org.springframework.core.io.Resource
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for uploading draft files to Moodle's `/webservice/upload.php` endpoint.
 */
interface UploadClient {
  /**
   * Uploads one or more files into the authenticated user's draft area.
   *
   * @param token Moodle web service token.
   * @param files collection of multipart [Resource] instances to upload (each must expose a filename).
   * @return list of uploaded [MoodleDraft] entries sharing the same `contextid` and `itemid`.
   */
  @PostExchange
  @ClientProfile("bootstrap-upload-client")
  fun uploadDrafts(
    @RequestParam token: String,
    @PhpMultipart("file") files: Collection<Resource>,
  ): String
}
