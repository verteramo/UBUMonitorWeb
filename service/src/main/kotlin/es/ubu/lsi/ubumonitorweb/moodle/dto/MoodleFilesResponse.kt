/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Response wrapper DTO returned by Moodle's `core_files_get_files` endpoint.
 *
 * @property files collection of files and directories within the queried file area.
 */
data class MoodleFilesResponse(
  val files: Collection<MoodleFile>,
)
