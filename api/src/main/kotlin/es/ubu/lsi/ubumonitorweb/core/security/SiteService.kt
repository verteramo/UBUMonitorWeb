/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.resolveRelativeUrls
import es.ubu.lsi.ubumonitorweb.domain.LoginStatus
import es.ubu.lsi.ubumonitorweb.domain.Passport
import es.ubu.lsi.ubumonitorweb.domain.SiteConfig
import es.ubu.lsi.ubumonitorweb.moodle.client.ToolMobileClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodlePublicConfig
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.web.client.RestClientException
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for discovering public Moodle site configurations and generating SSO launch URLs.
 *
 * @param toolMobileClient HTTP client for querying Moodle mobile tool endpoints.
 *
 * @see ToolMobileClient
 * @see SiteConfig
 * @see Passport
 */
@Service
@ImportHttpServices(
  ToolMobileClient::class,
)
class SiteService(
  private val i18n: I18nService,
  private val toolMobileClient: ToolMobileClient,
) {
  companion object {
    private const val URL_TEMPLATE: String = "%s?service=moodle_mobile_app&passport=%s"
  }

  /**
   * Active [Passport] generated during the most recent site discovery, or `null` if not yet initialized.
   */
  var passport: Passport? = null

  /**
   * Effective authentication mode supported by the Moodle site.
   */
  private val MoodlePublicConfig.loginStatus: LoginStatus
    get() =
      when { // Check site-wide access blocks
        maintenanceenabled == 1 -> LoginStatus.MAINTENANCE

        enablemobilewebservice != 1 -> LoginStatus.DISABLED

        // Check enabled authentication methods
        typeoflogin > 1 || tool_mfa_enabled == true -> LoginStatus.SSO

        typeoflogin == 1 && showloginform == 1 -> LoginStatus.CREDENTIALS

        // Fallback when multiple methods are available
        else -> LoginStatus.ALL
      }

  /**
   * Preferred site base URL, favoring HTTPS when configured.
   */
  private val MoodlePublicConfig.siteUrl: String
    get() = httpswwwroot.ifBlank { wwwroot }

  /**
   * SSO launch URL populated with a freshly generated [Passport] when SSO login is supported, or `null` otherwise.
   */
  private val MoodlePublicConfig.loginUrl: String?
    get() =
      if (loginStatus in listOf(LoginStatus.SSO, LoginStatus.ALL) && launchurl.isNotBlank()) {
        val newPassport = Passport(siteUrl)
        passport = newPassport

        URL_TEMPLATE.format(launchurl, newPassport.uuid)
      } else {
        null
      }

  /**
   * Custom authentication instructions with relative URLs resolved against [siteUrl], or `null` if absent or blank.
   */
  private val MoodlePublicConfig.loginInstructions: String?
    get() = authinstructions.takeIf { it.isNotBlank() }?.resolveRelativeUrls(siteUrl)

  /**
   * Site maintenance notice with relative URLs resolved against [siteUrl], or `null` if absent or blank.
   */
  private val MoodlePublicConfig.maintenanceMessage: String?
    get() = maintenancemessage.takeIf { it.isNotBlank() }?.resolveRelativeUrls(siteUrl)

  /**
   * Maps this [MoodlePublicConfig] DTO into a domain [SiteConfig].
   *
   * @return mapped [SiteConfig] instance.
   */
  private fun MoodlePublicConfig.toSiteConfig(): SiteConfig =
    SiteConfig(
      siteName = sitename,
      siteLogo = compactlogourl,
      loginStatus = loginStatus,
      loginUrl = loginUrl,
      loginInstructions = loginInstructions,
      maintenanceMessage = maintenanceMessage,
      logoutUrl = "$siteUrl/login/logout.php",
    )

  /**
   * Queries and extracts the public configuration of the target Moodle site.
   *
   * @return discovered [SiteConfig].
   * @throws ResponseStatusException with [HttpStatus.NOT_FOUND] if no valid Moodle site is found.
   */
  fun discover(): SiteConfig =
    try {
      toolMobileClient
        .getPublicConfig()
        .firstOrNull()
        ?.data
        ?.toSiteConfig()
    } catch (_: RestClientException) {
      null
    } ?: throw ResponseStatusException(
      HttpStatus.NOT_FOUND,
      i18n(Message.ERROR_SITE_NOT_FOUND),
    )
}
