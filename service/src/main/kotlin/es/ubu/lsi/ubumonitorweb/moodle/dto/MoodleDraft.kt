/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Response DTO representing a file uploaded to Moodle's draft area via `/webservice/upload.php`.
 *
 * @property contextid Moodle context identifier of the user.
 * @property itemid temporary draft item identifier used to move files into permanent storage.
 */
data class MoodleDraft(
  val contextid: Int,
  val itemid: Int,
)
