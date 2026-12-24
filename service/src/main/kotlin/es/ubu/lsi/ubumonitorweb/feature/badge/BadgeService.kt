/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.badge

import es.ubu.lsi.ubumonitorweb.core.cache.CacheService
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.catchClientError
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.getOrDefault
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.domain.Badge
import es.ubu.lsi.ubumonitorweb.feature.badge.BadgeMappingExtensions.toBadge
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreBadgesClient
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service responsible for retrieving, normalizing, and caching Moodle badges awarded to users.
 *
 * @property coreBadgesClient HTTP client for Moodle badges endpoints.
 * @property resourceResolver component for rewriting Moodle asset URLs into internal proxied endpoints.
 * @property cacheService service managing partitioned cache lookups and eviction.
 *
 * @see BadgeController
 * @see BadgeMappingExtensions
 */
@Service
@Loggable
@ImportHttpServices(CoreBadgesClient::class)
class BadgeService(
  private val coreBadgesClient: CoreBadgesClient,
  private val resourceResolver: ResourceResolver,
  private val cacheService: CacheService,
) {
  /**
   * Retrieves all badges awarded to [userId] across the Moodle site (both site-wide and course-level),
   * caching results under the authenticated user's partition [uid] and degrading gracefully to an empty
   * list if Moodle returns a `4xx` client error.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param userId numeric Moodle user identifier whose badges are requested.
   * @param siteUrl base URL of the Moodle site used to resolve public badge links.
   * @return cached or freshly fetched list of normalized [Badge] instances awarded to the user.
   */
  fun getUserBadges(
    uid: String,
    userId: Int,
    siteUrl: String,
  ): List<Badge> =
    cacheService.getOrLoad("badges", uid, userId) {
      catchClientError {
        coreBadgesClient.getUserBadges(userId).badges.map { it.toBadge(siteUrl, resourceResolver) }
      }.getOrDefault(emptyList())
    }
}
