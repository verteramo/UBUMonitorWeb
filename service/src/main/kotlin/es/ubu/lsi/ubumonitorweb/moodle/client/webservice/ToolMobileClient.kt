/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.client.resolver.AjaxRequestCollection
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleAjaxResponse
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleAutologinKey
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodlePublicConfig
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.GetExchange
import org.springframework.web.service.annotation.PostExchange
import java.net.URI

/**
 * HTTP client for Moodle Mobile public configuration discovery and web autologin endpoints.
 */
interface ToolMobileClient {
  /**
   * Retrieves the public site configuration and supported authentication methods.
   *
   * @param requests collection of argument maps for the AJAX request envelope (defaults to a single empty request).
   * @return AJAX response collection containing the public site metadata.
   */
  @PostExchange
  @ClientProfile("public-ajax-client")
  fun getPublicConfig(
    @AjaxRequestCollection requests: Collection<Map<String, Any?>> = listOf(emptyMap()),
  ): Collection<MoodleAjaxResponse<MoodlePublicConfig>>

  /**
   * Requests a single-use autologin key and target URL for establishing a web session.
   *
   * @param wstoken Moodle web service token.
   * @param privatetoken Moodle private token.
   * @return autologin key and target endpoint URL.
   */
  @PostExchange
  @ClientProfile("public-rest-client")
  fun getAutologinKey(
    @RequestParam wstoken: String,
    @RequestParam privatetoken: String,
  ): MoodleAutologinKey

  /**
   * Completes the web autologin handshake to populate the `MoodleSession` cookie.
   *
   * @param uri full autologin endpoint URI returned by [getAutologinKey].
   * @param key single-use autologin key.
   * @param userid Moodle user identifier.
   * @return raw HTTP response from the autologin redirect chain.
   */
  @GetExchange
  fun autologin(
    uri: URI,
    @RequestParam key: String,
    @RequestParam userid: Int,
  ): ResponseEntity<String>
}
