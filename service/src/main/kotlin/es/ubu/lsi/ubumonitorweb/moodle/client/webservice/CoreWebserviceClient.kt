/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for retrieving Moodle site and session metadata during authentication bootstrap.
 */
@ClientProfile("public-rest-client")
interface CoreWebserviceClient {
  /**
   * Retrieves site metadata, user identity, and enabled capabilities for the given [wstoken].
   *
   * @param wstoken Moodle web service token.
   * @return site and session information.
   */
  @PostExchange
  fun getSiteInfo(
    @RequestParam wstoken: String,
  ): MoodleSiteInfo
}
