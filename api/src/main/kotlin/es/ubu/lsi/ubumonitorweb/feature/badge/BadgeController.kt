/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.badge

import es.ubu.lsi.ubumonitorweb.domain.Badge
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for querying Moodle badges awarded to users on demand.
 *
 * @property badgeService service for retrieving, normalizing, and caching user badges.
 *
 * @see BadgeService
 */
@RestController
@RequestMapping("/badges")
class BadgeController(
  private val badgeService: BadgeService,
) {
  /**
   * Retrieves all badges awarded to the user identified by [userId] on the authenticated user's Moodle site.
   *
   * @param user authenticated user principal providing the cache partition and Moodle site context.
   * @param userId numeric Moodle user identifier whose badges are requested.
   * @return list of normalized [Badge] instances awarded to the target user.
   */
  @GetMapping("/users/{userId}")
  fun getUserBadges(
    @AuthenticationPrincipal user: User,
    @PathVariable userId: Int,
  ): List<Badge> = badgeService.getUserBadges(user.uid, userId, user.siteUrl)
}
