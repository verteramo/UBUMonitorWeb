package es.ubu.lsi.ubumonitorweb.feature.participant

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/api/participant")
class ParticipantController(
  private val participantService: ParticipantService,
) {
  @GetMapping("/badges")
  fun getUserBadges(): Any = participantService.getUserBadges()
}
