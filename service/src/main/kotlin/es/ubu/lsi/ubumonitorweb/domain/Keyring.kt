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
 * @property secret Base64-encoded secret loaded from Moodle Private files, or `null` when Private files cannot be used and a passphrase is required.
 */
data class Keyring(
  val token: String,
  val sesskey: String,
  val secret: String?,
)
