/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.participant

import es.ubu.lsi.ubumonitorweb.core.cache.CacheRegion
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreBadgesClient
import org.springframework.cache.annotation.Cacheable
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for fetching and caching user-level participant metadata from Moodle.
 *
 * @param coreBadgesClient HTTP client for Moodle badges endpoints.
 * @see ParticipantController
 * @see CacheRegion
 */
@Service
@ImportHttpServices(
  CoreBadgesClient::class,
)
class ParticipantService(
  private val coreBadgesClient: CoreBadgesClient,
) {
  /**
   * Retrieves the badges awarded to [user], cached by [User.uid].
   *
   * @param user authenticated domain user.
   * @return user badges payload from Moodle.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.USER_BADGES],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.UserScopeKey(#user.uid)",
  )
  fun getUserBadges(user: User): Any = coreBadgesClient.getUserBadges()
}
