/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for acquiring Moodle web service tokens via `/login/token.php`.
 */
@ClientProfile("public-token-client")
interface TokenClient {
  /**
   * Exchanges user credentials for a Moodle web service token and private token.
   *
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @return primary token and optional private token.
   */
  @PostExchange
  fun getToken(
    @RequestParam username: String,
    @RequestParam password: String,
  ): MoodleToken
}
