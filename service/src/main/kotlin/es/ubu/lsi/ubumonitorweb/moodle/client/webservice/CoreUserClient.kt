/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.client.resolver.PhpCollection
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for querying Moodle user profiles and managing user private files.
 */
@ClientProfile("public-rest-client")
interface CoreUserClient {
  /**
   * Retrieves Moodle user profiles matching the given [field] and [values].
   *
   * @param wstoken Moodle web service token.
   * @param field unique user field name (e.g., `"id"`, `"username"`, `"email"`).
   * @param values collection of field values to match.
   * @return collection of matching user profiles.
   */
  @PostExchange
  fun getUsersByField(
    @RequestParam wstoken: String,
    @RequestParam field: String,
    @PhpCollection values: Collection<Any>,
  ): Collection<MoodleUser>

  /**
   * Moves uploaded draft files into the authenticated user's private files area.
   *
   * @param wstoken Moodle web service token.
   * @param draftid draft item identifier returned by Moodle's `/webservice/upload.php` endpoint.
   */
  @PostExchange
  fun addUserPrivateFiles(
    @RequestParam wstoken: String,
    @RequestParam draftid: Int,
  )
}
