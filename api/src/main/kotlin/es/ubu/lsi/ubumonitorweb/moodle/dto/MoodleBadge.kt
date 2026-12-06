/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Essential fields of an awarded badge returned by Moodle's `core_badges_get_user_badges`.
 *
 * @property id badge definition identifier.
 * @property name display name of the badge.
 * @property description badge description text.
 * @property issuername name of the entity or user that issued the badge.
 * @property courseid optional course identifier if the badge is course-scoped.
 * @property uniquehash unique issuance hash identifying this award instance.
 * @property dateissued Unix epoch timestamp in seconds when the badge was issued.
 * @property dateexpire optional Unix epoch timestamp in seconds when the badge expires (`0` if never).
 * @property badgeurl URL pointing to the badge image.
 */
data class MoodleBadge(
  val id: Int,
  val name: String,
  val description: String,
  val issuername: String,
  val courseid: Int? = null,
  val uniquehash: String,
  val dateissued: Long,
  val dateexpire: Long? = null,
  val badgeurl: String,
)
