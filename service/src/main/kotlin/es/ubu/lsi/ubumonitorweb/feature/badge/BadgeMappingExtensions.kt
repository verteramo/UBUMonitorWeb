/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.badge

import es.ubu.lsi.ubumonitorweb.domain.Badge
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleBadge

/**
 * Extension functions for mapping raw Moodle badge DTOs into normalized domain models.
 */
object BadgeMappingExtensions {
  /**
   * Maps this [MoodleBadge] DTO into a normalized domain [Badge].
   *
   * @param siteUrl base URL of the Moodle site used to resolve public badge links.
   * @param resourceResolver component used to rewrite Moodle badge image URLs into internal proxied endpoints.
   * @return normalized [Badge] domain instance.
   */
  fun MoodleBadge.toBadge(
    siteUrl: String,
    resourceResolver: ResourceResolver,
  ): Badge =
    Badge(
      id = id,
      name = name,
      picture = resourceResolver.resolvePrivate(badgeurl),
      url = "$siteUrl/badges/badge.php?hash=$uniquehash",
    )
}
