/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.GetExchange

/**
 * HTTP client for downloading binary media assets from Moodle's `/webservice/pluginfile.php` endpoint.
 */
@ClientProfile("pluginfile-client")
interface ResourceClient {
  /**
   * Downloads a binary media asset located at [file] relative to Moodle's `/webservice/pluginfile.php` endpoint.
   *
   * @param file relative resource path after `pluginfile.php` (with leading slash).
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @GetExchange
  fun getResource(
    @RequestParam file: String,
  ): ResponseEntity<ByteArray>
}
