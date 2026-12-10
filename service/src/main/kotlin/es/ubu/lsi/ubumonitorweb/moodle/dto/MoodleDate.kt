/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Moodle web service DTO representing a scheduled activity date entry.
 *
 * @property timestamp base Unix epoch timestamp in seconds.
 * @property relativeto optional relative offset in seconds added to [timestamp].
 */
data class MoodleDate(
  val timestamp: Long,
  val relativeto: Long?,
)
