/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Data transfer object representing a Moodle course returned by enrollment services.
 *
 * @property id course identifier in Moodle
 * @property fullname full course name
 * @property lang forced course language code
 * @property category category identifier
 * @property progress completion progress percentage
 * @property completed whether the user has completed the course
 * @property enrolledusercount number of users enrolled in the course
 * @property summary course description summary
 * @property summaryformat format identifier of the summary
 * @property courseimage URL of the course overview image
 * @property visible whether the course is visible to students
 * @property hidden whether the user hid the course from the dashboard
 * @property isfavourite whether the user marked the course as favourite
 * @property startdate course start timestamp in epoch seconds
 * @property enddate course end timestamp in epoch seconds (`0` if unset)
 * @property lastaccess user's last access timestamp in epoch seconds (`0` or `null` if never accessed)
 */
data class MoodleCourse(
  val id: Int,
  val fullname: String,
  val lang: String?,
  val category: Int?,
  val progress: Double?,
  val completed: Boolean?,
  val enrolledusercount: Int?,
  val summary: String?,
  val summaryformat: Int?,
  val courseimage: String?,
  val visible: Boolean?,
  val hidden: Boolean?,
  val isfavourite: Boolean?,
  val startdate: Long?,
  val enddate: Long?,
  val lastaccess: Long?,
)
