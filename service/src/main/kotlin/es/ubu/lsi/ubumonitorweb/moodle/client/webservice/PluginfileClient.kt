/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.GetExchange
import java.net.URI

/**
 * HTTP client for downloading authenticated and public binary assets from Moodle's
 * `/webservice/pluginfile.php` endpoint.
 */
interface PluginfileClient {
  /**
   * Downloads an authenticated binary asset located at [file] relative to Moodle's
   * `/webservice/pluginfile.php` endpoint using the active session credentials.
   *
   * @param file relative resource path after `pluginfile.php` (with leading slash).
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @GetExchange
  @ClientProfile("private-pluginfile-client")
  fun getFile(
    @RequestParam file: String,
  ): ResponseEntity<ByteArray>

  /**
   * Downloads an authenticated binary asset located at [file] using an explicit [token],
   * suitable for bootstrap flows before a security context exists.
   *
   * @param token Moodle web service token.
   * @param file relative resource path after `pluginfile.php` (with leading slash).
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @GetExchange
  @ClientProfile("public-pluginfile-client")
  fun getFile(
    @RequestParam token: String,
    @RequestParam file: String,
  ): ResponseEntity<ByteArray>

  /**
   * Downloads a public binary asset directly from [uri] without requiring
   * an authenticated session.
   *
   * @param uri full target URI of the public Moodle asset.
   * @return raw HTTP response containing the asset bytes and upstream headers.
   */
  @GetExchange
  fun getFile(uri: URI): ResponseEntity<ByteArray>
}
