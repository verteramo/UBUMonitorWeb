package es.ubu.lsi.ubumonitorweb.feature.participant

import es.ubu.lsi.ubumonitorweb.moodle.client.CoreBadgesClient
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

@Service
@ImportHttpServices(
  CoreBadgesClient::class,
)
class ParticipantService(
  private val coreBadgesClient: CoreBadgesClient,
) {
  fun getUserBadges(): Any = coreBadgesClient.getUserBadges()
}
