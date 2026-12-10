/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for encapsulating the user's active Moodle session credentials.
 *
 * @property token web service access token (`wstoken`) used for API calls.
 * @property sesskey CSRF session token (`sesskey`) used for authenticated web requests.
 */
data class Keyring(
  val token: String,
  val sesskey: String,
)
