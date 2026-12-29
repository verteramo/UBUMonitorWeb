/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.web

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.service.annotation.GetExchange

/**
 * HTTP client for scraping authenticated Moodle web session profile pages.
 */
@ClientProfile("public-useredit-client")
interface LoginClient {
  /**
   * Fetches the user profile edit page (`/user/edit.php`) to verify an active web session
   * and scrape the `sesskey` and site timezone.
   *
   * @return raw HTML response of the user edit form.
   */
  @GetExchange
  fun getUserEditPage(): ResponseEntity<String>
}
