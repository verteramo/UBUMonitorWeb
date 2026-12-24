/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model representing an enrolled Moodle course.
 *
 * @property id course identifier in Moodle.
 * @property name full course name.
 * @property lang forced course language code.
 * @property picture URL of the course overview image.
 * @property category resolved category name.
 * @property summary course description summary rendered as HTML.
 * @property enrolledUserCount number of users enrolled in the course.
 * @property progress completion progress percentage.
 * @property isCompleted whether the user has completed the course.
 * @property isVisible whether the course is visible to students.
 * @property isHidden whether the user hid the course from the dashboard.
 * @property isFavourite whether the user marked the course as favourite.
 * @property startDateTs course start timestamp in epoch seconds.
 * @property endDateTs course end timestamp in epoch seconds.
 * @property lastAccessTs user's last access timestamp in epoch seconds.
 * @property url absolute URL to the course page in Moodle.
 * @property snapshots list of persisted snapshot metadata available for this course.
 */
data class Course(
  val id: Int,
  val name: String,
  val lang: String?,
  val picture: String?,
  val category: String?,
  val summary: String?,
  val enrolledUserCount: Int?,
  val progress: Double?,
  val isCompleted: Boolean,
  val isVisible: Boolean,
  val isHidden: Boolean,
  val isFavourite: Boolean,
  val startDateTs: Long?,
  val endDateTs: Long?,
  val lastAccessTs: Long?,
  val url: String,
  val snapshots: List<Snapshot>,
)
