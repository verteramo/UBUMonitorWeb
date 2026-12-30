/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.select
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.sesskey
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.siteTimezone
import es.ubu.lsi.ubumonitorweb.moodle.client.web.LoginClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.ToolMobileClient
import es.ubu.lsi.ubumonitorweb.persistence.VaultDocument
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.service.registry.ImportHttpServices
import java.net.URI

/**
 * Service for establishing, validating, and clearing Moodle web sessions.
 *
 * @param toolMobileClient HTTP client for obtaining mobile autologin keys.
 * @param loginClient HTTP client for scraping authenticated Moodle web session pages.
 * @param cookieService service for managing HTTP session cookies across Moodle requests.
 * @param i18n internationalization service used to format error messages.
 */
@Service
@Loggable
@ImportHttpServices(
  ToolMobileClient::class,
  LoginClient::class,
)
class SessionService(
  private val toolMobileClient: ToolMobileClient,
  private val loginClient: LoginClient,
  private val cookieService: CookieService,
  private val i18n: I18nService,
) {
  private fun conflict(message: Message): Nothing = throw ResponseStatusException(HttpStatus.CONFLICT, i18n(message))

  private fun LoginClient.fetchProfile(): ResponseEntity<String>? =
    getUserEditPage().takeIf { it.select("body#page-user-edit").isNotEmpty() }

  private fun testlogin(cookie: VaultDocument.Vault.Cookie): ResponseEntity<String>? =
    cookieService.run {
      clearStore()
      addCookie(cookie)
      loginClient.fetchProfile()
    }

  private fun autologin(
    token: String,
    privateToken: String,
    userId: Int,
  ): ResponseEntity<String>? {
    cookieService.clearStore()
    return toolMobileClient.getAutologinKey(token, privateToken).let {
      toolMobileClient.autologin(URI(it.autologinurl), it.key, userId)
      loginClient.fetchProfile()
    }
  }

  /**
   * Reuses [cachedCookie] if still valid, otherwise performs a fresh mobile autologin handshake.
   *
   * @param token Moodle web service token.
   * @param privateToken Moodle private token required for autologin fallback.
   * @param userId numeric Moodle user identifier.
   * @param cachedCookie previously stored `MoodleSession` cookie, if any.
   * @return triple containing the active `MoodleSession` cookie, `sesskey`, and optional `siteTimezone`.
   */
  fun establish(
    token: String,
    privateToken: String,
    userId: Int,
    cachedCookie: VaultDocument.Vault.Cookie?,
  ): Triple<VaultDocument.Vault.Cookie, String, String?> {
    val profile =
      cachedCookie?.let(::testlogin) ?: autologin(token, privateToken, userId)
        ?: conflict(Message.ERROR_AUTH_LOGIN_FAILED)

    val sesskey = profile.sesskey ?: conflict(Message.ERROR_AUTH_SESSKEY_MISSING)
    val cookie = cookieService.getCookie("MoodleSession") ?: conflict(Message.ERROR_AUTH_COOKIE_MISSING)

    return Triple(cookie, sesskey, profile.siteTimezone)
  }

  /**
   * Clears the local HTTP cookie store without terminating the remote Moodle web session.
   */
  fun clear() = cookieService.clearStore()
}
