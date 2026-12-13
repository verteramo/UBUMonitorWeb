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
import java.net.URI

/**
 * HTTP client for downloading authenticated and public binary media assets from Moodle.
 */
interface ResourceClient {
  /**
   * Downloads an authenticated binary media asset located at [file] relative to Moodle's
   * `/webservice/pluginfile.php` endpoint using the active session credentials.
   *
   * @param file relative resource path after `pluginfile.php` (with leading slash).
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @ClientProfile("pluginfile-client")
  fun getPrivateResource(
    @RequestParam file: String,
  ): ResponseEntity<ByteArray>

  /**
   * Downloads a public binary media asset directly from [uri] without requiring
   * an authenticated session.
   *
   * @param uri full target URI of the public Moodle asset.
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @GetExchange
  fun getPublicResource(uri: URI): ResponseEntity<ByteArray>
}
