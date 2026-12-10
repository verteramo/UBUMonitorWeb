/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleBadge
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for retrieving Moodle user badges.
 */
@ClientProfile("webservice-client")
interface CoreBadgesClient {
  /**
   * Wrapper payload containing the user's awarded badges.
   *
   * @property badges list of awarded badges.
   */
  data class UserBadgesResponse(
    val badges: List<MoodleBadge> = emptyList(),
  )

  /**
   * Retrieves the badges awarded to the specified user.
   *
   * @param userid Moodle user identifier.
   * @return response wrapper containing the list of badges.
   */
  @PostExchange
  fun getUserBadges(
    @RequestParam userid: Int,
  ): UserBadgesResponse
}
