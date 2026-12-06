/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.badge

import es.ubu.lsi.ubumonitorweb.core.system.ConversionExtensions.badgePictureUrl
import es.ubu.lsi.ubumonitorweb.domain.Badge
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleBadge

/**
 * Extension functions for mapping raw Moodle badge DTOs into normalized domain models.
 */
object BadgeMappingExtensions {
  /**
   * Maps this [MoodleBadge] DTO into a normalized domain [Badge].
   *
   * @param siteUrl base URL of the Moodle site used to resolve public badge links.
   * @return normalized [Badge] domain instance.
   */
  fun MoodleBadge.toBadge(siteUrl: String): Badge =
    Badge(
      id = id,
      name = name,
      picture = badgeurl.badgePictureUrl,
      url = "$siteUrl/badges/badge.php?hash=$uniquehash",
    )
}
