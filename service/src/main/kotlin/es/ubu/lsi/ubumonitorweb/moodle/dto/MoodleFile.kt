/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * DTO representing a file or directory entry returned by Moodle's `core_files_get_files` endpoint.
 *
 * @property filename name of the file or directory.
 * @property isdir whether the entry represents a directory (`true`) or a file (`false`).
 * @property url direct download URL of the file, or `null` for directories.
 */
data class MoodleFile(
  val filename: String,
  val isdir: Boolean,
  val url: String?,
)
