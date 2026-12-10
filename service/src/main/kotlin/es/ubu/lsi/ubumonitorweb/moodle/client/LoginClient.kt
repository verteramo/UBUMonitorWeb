/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for Moodle token acquisition and web session profile endpoints.
 */
interface LoginClient {
  /**
   * Exchanges user credentials for a Moodle web service token and private token.
   *
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @return primary token and optional private token.
   */
  @ClientProfile("token-client")
  fun getToken(
    @RequestParam username: String,
    @RequestParam password: String,
  ): MoodleToken

  /**
   * Fetches the user profile edit page (`/user/edit.php`) to verify an active web session
   * and scrape the `sesskey` and site timezone.
   *
   * @return raw HTML response of the user edit form.
   */
  @ClientProfile("profile-client")
  fun getProfile(): ResponseEntity<String>
}
