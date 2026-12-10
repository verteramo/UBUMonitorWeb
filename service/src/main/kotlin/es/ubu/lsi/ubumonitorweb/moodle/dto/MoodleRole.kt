/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Role summary assigned to a Moodle participant within a course context.
 *
 * @property shortname unique short identifier of the role (e.g., `student`, `editingteacher`).
 */
data class MoodleRole(
  val shortname: String,
)
