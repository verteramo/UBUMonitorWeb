/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Moodle web service DTO representing the essential profile fields of a user
 * returned by `core_enrol_get_enrolled_users` and `core_user_get_users_by_field`.
 *
 * @property id unique Moodle user identifier.
 * @property fullname full display name of the user.
 * @property username login username, or `null` if restricted by privacy settings.
 * @property email email address, or `null` if hidden or unavailable.
 * @property phone1 primary phone number, or `null` if unset.
 * @property phone2 secondary phone number, or `null` if unset.
 * @property firstaccess Unix epoch timestamp in seconds of the first site access.
 * @property lastaccess Unix epoch timestamp in seconds of the most recent site access.
 * @property lastcourseaccess Unix epoch timestamp in seconds of the most recent course access.
 * @property country ISO country code, or `null` if unset.
 * @property timezone preferred IANA timezone identifier, numeric UTC offset, or `"99"` for server default.
 * @property profileimageurl raw URL of the user's profile picture returned by Moodle.
 * @property groups course groups to which the user belongs.
 * @property roles roles assigned to the user within the course context.
 * @property enrolledcourses courses in which the user is enrolled.
 */
data class MoodleUser(
  val id: Int,
  val fullname: String,
  val username: String?,
  val email: String?,
  val phone1: String?,
  val phone2: String?,
  val firstaccess: Long?,
  val lastaccess: Long?,
  val lastcourseaccess: Long?,
  val country: String?,
  val timezone: String?,
  val profileimageurl: String?,
  val groups: List<MoodleGroup>?,
  val roles: List<MoodleRole>?,
  val enrolledcourses: List<MoodleEnrolledCourse>?,
)
