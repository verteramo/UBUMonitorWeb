/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import com.fasterxml.jackson.annotation.JsonAlias
import tools.jackson.databind.JsonNode

/**
 * DTO for mapping Moodle service error responses.
 *
 * Error response from `/login/token.php`:
 * ```json
 * {
 *   "error": "A required parameter (username) was missing",
 *   "errorcode": "missingparam",
 *   "stacktrace": null,
 *   "debuginfo": null,
 *   "reproductionlink": null
 * }
 * ```
 *
 * Error response from `/lib/ajax/service.php`:
 * ```json
 * {
 *   "error": "Coding error detected, it must be fixed by a programmer: Invalid json in request: Syntax error",
 *   "errorcode": "codingerror",
 *   "stacktrace": null,
 *   "debuginfo": null,
 *   "reproductionlink": null
 * }
 * ```
 *
 * Nested error response from `/lib/ajax/service.php`:
 * ```json
 * [
 *   {
 *     "error": true,
 *     "exception": {
 *       "message": "Invalid parameter value detected",
 *       "errorcode": "invalidparameter",
 *       "link": "[https://school.moodledemo.net/](https://school.moodledemo.net/)",
 *       "moreinfourl": "[http://docs.moodle.org/502/en/error/debug/invalidparameter](http://docs.moodle.org/502/en/error/debug/invalidparameter)"
 *     }
 *   }
 * ]
 * ```
 *
 * JSON error response from `/webservice/rest/server.php`:
 * ```json
 * {
 *   "exception": "core\\exception\\moodle_exception",
 *   "errorcode": "invalidtoken",
 *   "message": "Invalid token - token not found"
 * }
 * ```
 *
 * XML error response from `/webservice/rest/server.php`:
 * ```xml
 * <?xml version="1.0" encoding="UTF-8"?>
 * <EXCEPTION class="core\exception\moodle_exception">
 *     <ERRORCODE>invalidtoken</ERRORCODE>
 *     <MESSAGE>Invalid token - token not found</MESSAGE>
 * </EXCEPTION>
 * ```
 *
 * @param code Moodle error code.
 * @param message original Moodle error message.
 * @param node nested exception node included in AJAX service errors.
 *
 * @see ClientException
 * @see MoodleExceptionInterceptor
 */
class ClientError(
  @JsonAlias("errorcode", "ERRORCODE") code: String?,
  @JsonAlias("error", "message", "MESSAGE") message: String?,
  @JsonAlias("exception") node: JsonNode? = null,
) {
  /**
   * Resolved Moodle error code.
   */
  val status: String? = node?.takeIf { it.isObject }?.get("errorcode")?.asString() ?: code

  /**
   * Resolved Moodle error message.
   */
  val detail: String? = node?.takeIf { it.isObject }?.get("message")?.asString() ?: message?.takeIf { it != "true" }

  /**
   * Whether the DTO represents a valid Moodle error.
   */
  val isValid: Boolean
    get() = !status.isNullOrBlank() && !detail.isNullOrBlank()
}
