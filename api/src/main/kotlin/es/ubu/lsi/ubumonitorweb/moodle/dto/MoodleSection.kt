/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Moodle web service DTO representing the essential fields of a course section
 * returned by `core_course_get_contents`.
 *
 * @property id unique section identifier.
 * @property name display title of the section, or `null` if unnamed.
 * @property visible visibility flag (`1` = visible, `0` = hidden).
 * @property section zero-based positional index of the section within the course.
 * @property uservisible whether the section is accessible to the current user.
 * @property modules list of activity and resource modules contained in the section.
 */
data class MoodleSection(
  val id: Int,
  val name: String?,
  val visible: Int,
  val section: Int?,
  val uservisible: Boolean?,
  val modules: List<MoodleModule>,
)
