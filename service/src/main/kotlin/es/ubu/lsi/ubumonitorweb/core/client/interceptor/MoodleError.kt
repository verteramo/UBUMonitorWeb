/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.interceptor

import com.fasterxml.jackson.annotation.JsonAlias
import tools.jackson.databind.JsonNode

/**
 * DTO for deserializing Moodle web service and AJAX error payloads across JSON and XML formats.
 *
 * @param code raw Moodle error code.
 * @param message raw Moodle error message.
 * @param node nested `exception` node returned by `/lib/ajax/service.php` batch calls.
 */
class MoodleError(
  @JsonAlias("errorcode", "ERRORCODE") code: String?,
  @JsonAlias("error", "message", "MESSAGE") message: String?,
  @JsonAlias("exception") node: JsonNode? = null,
) {
  /** Resolved Moodle error code. */
  val status: String? = node?.takeIf { it.isObject }?.get("errorcode")?.asString() ?: code

  /** Resolved human-readable Moodle error message. */
  val detail: String? = node?.takeIf { it.isObject }?.get("message")?.asString() ?: message?.takeIf { it != "true" }

  /** Whether both [status] and [detail] were resolved to non-blank values. */
  val isValid: Boolean
    get() = !status.isNullOrBlank() && !detail.isNullOrBlank()
}
