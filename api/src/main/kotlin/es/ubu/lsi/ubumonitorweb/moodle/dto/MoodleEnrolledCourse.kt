/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Minimal representation of an enrolled course nested within a Moodle participant profile.
 *
 * @property fullname full display name of the course.
 */
data class MoodleEnrolledCourse(
  val fullname: String,
)
