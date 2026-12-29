/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Response wrapper DTO returned by Moodle's `core_badges_get_user_badges` endpoint.
 *
 * @property badges collection of badges awarded to the user.
 */
data class MoodleBadgesResponse(
  val badges: Collection<MoodleBadge>,
)
