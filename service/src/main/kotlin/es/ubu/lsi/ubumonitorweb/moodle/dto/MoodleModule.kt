/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Moodle web service DTO representing the essential fields of an activity or resource module
 * inside a course section.
 *
 * @property id unique course module identifier.
 * @property url direct URL to the module view, or `null` for labels/inline items.
 * @property name display name of the module.
 * @property visible visibility flag (`1` = visible, `0` = hidden), or `null` if omitted.
 * @property uservisible whether the module is accessible to the current user.
 * @property modname internal module plugin name (e.g., `assign`, `quiz`, `resource`).
 * @property purpose pedagogical purpose category reported by Moodle.
 * @property modplural localized plural display name of the module type.
 * @property completion completion tracking mode (`0` = disabled, `1` = manual, `2` = automatic).
 * @property dates scheduled open/due dates associated with the module.
 */
data class MoodleModule(
  val id: Int,
  val url: String?,
  val name: String,
  val visible: Int?,
  val uservisible: Boolean?,
  val modname: String,
  val purpose: String,
  val modplural: String,
  val completion: Int?,
  val dates: List<MoodleDate>,
)
