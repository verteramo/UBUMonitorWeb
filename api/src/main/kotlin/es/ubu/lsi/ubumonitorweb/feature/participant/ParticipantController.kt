/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.participant

import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for retrieving user-level participant metadata and achievements.
 *
 * @param participantService service for fetching user badges and participant details.
 * @see ParticipantService
 */
@RestController
@RequestMapping("/api/participant")
class ParticipantController(
  private val participantService: ParticipantService,
) {
  /**
   * Retrieves the badges awarded to the authenticated user.
   *
   * @param user authenticated user principal.
   * @return raw or normalized user badges payload from Moodle.
   */
  @GetMapping("/badges")
  fun getUserBadges(
    @AuthenticationPrincipal user: User,
  ): Any = participantService.getUserBadges(user)
}
