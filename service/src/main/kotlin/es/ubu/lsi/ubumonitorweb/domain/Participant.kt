/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing a user enrolled in a Moodle course.
 *
 * @property id unique Moodle user identifier.
 * @property username user login name, or `null` if restricted by privacy settings.
 * @property email user email address, or `null` if hidden or unavailable.
 * @property fullName full display name of the participant.
 * @property picture URL of the profile picture, or `null` if unavailable.
 * @property firstAccessTs Unix timestamp of the first access to the site, or `null` if never accessed.
 * @property lastAccessTs Unix timestamp of the most recent site access, or `null` if never accessed.
 * @property lastCourseAccessTs Unix timestamp of the most recent access to the course, or `null` if never accessed.
 * @property country ISO country code of the participant, or `null` if unset.
 * @property phones set of phone numbers associated with the participant.
 * @property groups list of group names to which the participant belongs in the course.
 * @property roles list of role names assigned to the participant in the course context.
 * @property courses list of courses in which the participant is enrolled.
 * @property badges list of Moodle badges awarded to the participant in the course.
 */
data class Participant(
  val id: Int,
  val username: String?,
  val email: String?,
  val fullName: String,
  val picture: String?,
  val firstAccessTs: Long?,
  val lastAccessTs: Long?,
  val lastCourseAccessTs: Long?,
  val country: String?,
  val phones: Set<String>,
  val groups: List<String>,
  val roles: List<String>,
  val courses: List<String>,
  val badges: List<Badge>,
)
