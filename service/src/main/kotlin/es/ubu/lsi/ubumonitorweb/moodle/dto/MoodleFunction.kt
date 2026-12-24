/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * DTO representing an enabled web service function entry in [MoodleSiteInfo.functions].
 *
 * @property name Moodle web service function name (e.g., `core_files_get_files`).
 * @property version version string of the function, or `null` if unavailable.
 */
data class MoodleFunction(
  val name: String,
  val version: String?,
)
