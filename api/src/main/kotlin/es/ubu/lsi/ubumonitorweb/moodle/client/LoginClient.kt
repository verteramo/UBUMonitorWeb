/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.Client
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam

/**
 * Declarative HTTP client for interacting with Moodle authentication and web session endpoints.
 *
 * Provides access to the token acquisition endpoint (`/login/token.php`) for credential-based
 * authentication and to the user profile edit form (`/user/edit.php`) for verifying active web
 * sessions and scraping the session `sesskey` and site timezone.
 *
 * @see es.ubu.lsi.ubumonitorweb.core.security.AuthService
 */
interface LoginClient {
  /**
   * Requests a Moodle web service token and private token using standard username and password
   * credentials via `/login/token.php`.
   *
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @return [MoodleToken] containing the primary `token` and optional `privatetoken`.
   */
  @Client("login-token-client")
  fun getToken(
    @RequestParam username: String,
    @RequestParam password: String,
  ): MoodleToken

  /**
   * Retrieves the HTML content of the Moodle user profile edit page (`/user/edit.php`) using the
   * active `MoodleSession` cookie in the HTTP cookie store.
   *
   * Used during authentication to validate whether a cached session cookie is still active and
   * to extract the session `sesskey` and site timezone from the rendered page.
   *
   * @return [ResponseEntity] containing the raw HTML body of the user edit page.
   */
  @Client("user-edit-client")
  fun getUserEditForm(): ResponseEntity<String>
}
