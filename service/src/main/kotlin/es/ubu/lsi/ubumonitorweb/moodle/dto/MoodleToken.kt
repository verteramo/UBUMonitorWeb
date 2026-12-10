/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Authentication credentials returned by Moodle's token endpoint (`login/token.php`).
 *
 * @property token primary web service token used to authorize API requests.
 * @property privatetoken optional secondary token required for privileged operations such as autologin.
 */
data class MoodleToken(
  val token: String,
  val privatetoken: String?,
)
