/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import com.github.benmanes.caffeine.cache.Cache
import com.github.benmanes.caffeine.cache.Caffeine
import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.resolveRelativeUrls
import es.ubu.lsi.ubumonitorweb.domain.Passport
import es.ubu.lsi.ubumonitorweb.domain.Site
import es.ubu.lsi.ubumonitorweb.domain.SiteStatus
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.ToolMobileClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodlePublicConfig
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.service.registry.ImportHttpServices
import java.util.UUID
import kotlin.io.encoding.Base64

/**
 * Service for discovering public Moodle site configurations and managing SSO launch passports.
 *
 * @param i18n internationalization service used to format error messages.
 * @param properties authentication configuration properties governing pending SSO passports.
 * @param toolMobileClient HTTP client for querying Moodle mobile tool endpoints.
 * @param resourceResolver component for resolving public site logo URLs.
 *
 * @see ToolMobileClient
 * @see AuthProperties
 * @see Site
 * @see Passport
 */
@Service
@Loggable
@ImportHttpServices(
  ToolMobileClient::class,
)
class SiteService(
  private val i18n: I18nService,
  private val properties: AuthProperties,
  private val toolMobileClient: ToolMobileClient,
  private val resourceResolver: ResourceResolver,
) {
  companion object {
    private const val LOGIN_URL_TEMPLATE: String = "%s?service=moodle_mobile_app&passport=%s"
  }

  private val passports: Cache<String, Passport> =
    Caffeine
      .newBuilder()
      .maximumSize(properties.passport.maxSize)
      .expireAfterWrite(properties.passport.ttl)
      .build()

  /**
   * Effective authentication mode supported by the Moodle site.
   */
  private val MoodlePublicConfig.siteStatus: SiteStatus
    get() =
      when {
        maintenanceenabled == 1 -> SiteStatus.MAINTENANCE
        enablemobilewebservice != 1 -> SiteStatus.DISABLED
        typeoflogin > 1 || tool_mfa_enabled == true -> SiteStatus.SSO
        typeoflogin == 1 && showloginform == 1 -> SiteStatus.CREDENTIALS
        else -> SiteStatus.ALL
      }

  /**
   * Preferred site base URL, favoring HTTPS when configured.
   */
  private val MoodlePublicConfig.siteUrl: String
    get() = httpswwwroot.ifBlank { wwwroot }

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
   * Builds an SSO launch URL populated with a freshly generated [Passport] when SSO login
   * is supported, or `null` otherwise.
   */
  private fun MoodlePublicConfig.createLoginUrl(): String? =
    when (siteStatus) {
      SiteStatus.SSO, SiteStatus.ALL -> {
        launchurl.takeIf { it.isNotBlank() }?.let { url ->
          Passport(siteUrl, UUID.randomUUID().toString())
            .also { passports.put(it.signature, it) }
            .let { LOGIN_URL_TEMPLATE.format(url, it.value) }
        }
      }

      else -> {
        null
      }
    }

  /**
   * Maps this [MoodlePublicConfig] DTO into a domain [Site].
   *
   * @return mapped [Site] instance.
   */
  private fun MoodlePublicConfig.toSite(): Site =
    Site(
      name = sitename,
      logo = resourceResolver.resolvePublic(compactlogourl),
      status = siteStatus,
      loginUrl = createLoginUrl(),
      loginInstructions = loginInstructions,
      maintenanceMessage = maintenanceMessage,
      logoutUrl = "$siteUrl/login/logout.php",
    )

  /**
   * Queries and extracts the public configuration of the target Moodle site.
   *
   * @return discovered [Site].
   * @throws ResponseStatusException with [HttpStatus.NOT_FOUND] if no valid Moodle site is found.
   */
  fun discover(): Site =
    runCatching {
      toolMobileClient
        .getPublicConfig()
        .firstOrNull()
        ?.data
        ?.toSite()
    }.getOrNull() ?: throw ResponseStatusException(
      HttpStatus.NOT_FOUND,
      i18n(Message.ERROR_SITE_NOT_FOUND),
    )

  /**
   * Decodes a Base64-encoded Moodle SSO launch token (`<signature>:::<token>[:::<privatetoken>]`).
   *
   * See: https://github.com/moodle/moodle/blob/main/public/admin/tool/mobile/launch.php#L100
   *
   * @throws ResponseStatusException with [HttpStatus.BAD_REQUEST] if the payload cannot be decoded or is malformed.
   */
  private val String.passportPayload: Pair<String, MoodleToken>
    get() =
      runCatching {
        Base64
          .decode(this)
          .decodeToString()
          .split(":::")
          .run { Pair(get(0), MoodleToken(get(1), getOrNull(2))) }
      }.getOrElse { throw ResponseStatusException(HttpStatus.BAD_REQUEST, i18n(Message.ERROR_AUTH_PASSPORT_INVALID)) }

  /**
   * Decodes the Base64 SSO [token], locates and atomically consumes the matching pending [Passport],
   * and returns the target site URL alongside the unwrapped [MoodleToken].
   *
   * @param token Base64 SSO payload received from Moodle's launch callback.
   * @return pair of target site URL and unwrapped [MoodleToken].
   * @throws ResponseStatusException with [HttpStatus.BAD_REQUEST] if [token] is malformed or the passport is missing/expired.
   */
  fun consumePassport(token: String): Pair<String, MoodleToken> =
    token.passportPayload.let { (signature, moodleToken) ->
      passports.asMap().remove(signature)?.let { Pair(it.site, moodleToken) } ?: throw ResponseStatusException(
        HttpStatus.BAD_REQUEST,
        i18n(Message.ERROR_AUTH_PASSPORT_MISSING),
      )
    }
}
