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
  ERROR_HTTP_HEADER_MISSING("error.http.header-missing"),

  /**
   * Error message when the Moodle session key (`sesskey`) is missing.
   */
  ERROR_AUTH_SESSKEY_MISSING("error.auth.sesskey-missing"),

  /**
   * Error message when a required authentication cookie is missing.
   */
  ERROR_AUTH_COOKIE_MISSING("error.auth.cookie-missing"),

  /**
   * Error message when an authentication token is missing.
   */
  ERROR_AUTH_TOKEN_MISSING("error.auth.token-missing"),

  /**
   * Error message when an authentication passport is missing.
   */
  ERROR_AUTH_PASSPORT_MISSING("error.auth.passport-missing"),

  /**
   * Error message when the provided authentication passport is invalid or expired.
   */
  ERROR_AUTH_PASSPORT_INVALID("error.auth.passport-invalid"),

  /**
   * Error message when user authentication or login fails.
   */
  ERROR_AUTH_LOGIN_FAILED("error.auth.login-failed"),

  /**
   * Error message when no valid Moodle site was found.
   */
  ERROR_SITE_NOT_FOUND("error.site.not-found"),

  /**
   * Error message when an upstream request times out.
   */
  ERROR_NETWORK_TIMEOUT("error.network.timeout"),

  /**
   * Error message when an upstream host cannot be reached.
   */
  ERROR_NETWORK_UNREACHABLE("error.network.unreachable"),

  /**
   * Error message when a TLS/SSL handshake with the upstream host fails.
   */
  ERROR_NETWORK_SSL("error.network.ssl"),

  /**
   * Error message when an upstream host returns an invalid or incomplete response.
   */
  ERROR_NETWORK_BAD_GATEWAY("error.network.bad-gateway"),
}
