/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.locale

/**
 * Enumeration of internationalization message keys used throughout the application.
 *
 * Each constant maps to a specific localization message code defined in message property bundles.
 *
 * @property code message property key used by [I18nService].
 */
enum class Message(
  val code: String,
) {
  /**
   * Error message when a required HTTP header is missing from the request.
   */
  ERROR_HTTP_HEADER_MISSING("error.http_header_missing"),

  /**
   * Error message when the Moodle session key (`sesskey`) is missing.
   */
  ERROR_AUTH_SESSKEY_MISSING("error.auth_sesskey_missing"),

  /**
   * Error message when a required authentication cookie is missing.
   */
  ERROR_AUTH_COOKIE_MISSING("error.auth_cookie_missing"),

  /**
   * Error message when an authentication token is missing.
   */
  ERROR_AUTH_TOKEN_MISSING("error.auth_token_missing"),

  /**
   * Error message when an authentication passport is missing.
   */
  ERROR_AUTH_PASSPORT_MISSING("error.auth_passport_missing"),

  /**
   * Error message when the provided authentication passport is invalid or expired.
   */
  ERROR_AUTH_PASSPORT_INVALID("error.auth_passport_invalid"),

  /**
   * Error message when user authentication or login fails.
   */
  ERROR_AUTH_LOGIN_FAILED("error.auth_login_failed"),
}
