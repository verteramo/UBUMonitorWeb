/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.domain.Keyring
import es.ubu.lsi.ubumonitorweb.domain.Site
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.feature.auth.AuthMappingExtensions.computeUid
import es.ubu.lsi.ubumonitorweb.feature.auth.AuthMappingExtensions.normalizedEmail
import es.ubu.lsi.ubumonitorweb.feature.auth.AuthMappingExtensions.toUser
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreUserClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreWebserviceClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.TokenClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import es.ubu.lsi.ubumonitorweb.persistence.VaultDocument
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for authenticating users against Moodle endpoints and managing their session lifecycle.
 *
 * @param tokenClient HTTP client for acquiring Moodle web service tokens via `/login/token.php`.
 * @param coreUserClient HTTP client for querying Moodle user profiles.
 * @param coreWebserviceClient HTTP client for retrieving Moodle site and session metadata.
 * @param resourceResolver component for resolving Moodle user picture URLs.
 * @param i18n internationalization service used to format error messages.
 * @param siteService service for resolving Moodle site configurations and consuming SSO passports.
 * @param userService service for persisting user records, site-scoped encrypted vaults, and preferences.
 * @param sessionService service for establishing, validating, and clearing Moodle web sessions.
 * @param secretService service for resolving or initializing the snapshot encryption secret in Moodle Private files.
 *
 * @see AuthController
 * @see SiteService
 * @see UserService
 * @see SessionService
 * @see SecretService
 */
@Service
@Loggable
@EnableConfigurationProperties(
  AuthProperties::class,
)
@ImportHttpServices(
  TokenClient::class,
  CoreUserClient::class,
  CoreWebserviceClient::class,
)
class AuthService(
  private val tokenClient: TokenClient,
  private val coreUserClient: CoreUserClient,
  private val coreWebserviceClient: CoreWebserviceClient,
  private val resourceResolver: ResourceResolver,
  private val i18n: I18nService,
  private val siteService: SiteService,
  private val userService: UserService,
  private val sessionService: SessionService,
  private val secretService: SecretService,
) {
  /**
   * Resolves user and site metadata from [moodleToken], establishes an active Moodle web session
   * (`MoodleSession` and `sesskey`), resolves the snapshot encryption secret, and updates the
   * encrypted site-scoped vault.
   *
   * @param moodleToken validated Moodle web service and private tokens.
   * @return pair containing the authenticated [User] and session [Keyring].
   * @throws ResponseStatusException with `409 Conflict` if required tokens, session cookies,
   * or `sesskey` cannot be resolved.
   */
  private fun establishSession(moodleToken: MoodleToken): Pair<User, Keyring> {
    val moodleSiteInfo = coreWebserviceClient.getSiteInfo(moodleToken.token)
    val moodleUser =
      coreUserClient.getUsersByField(moodleToken.token, "id", listOf(moodleSiteInfo.userid)).firstOrNull()

    val uid = computeUid(moodleUser?.normalizedEmail, moodleSiteInfo.siteurl, moodleSiteInfo.userid)
    val vault = userService.getVault(uid, moodleSiteInfo.siteurl, moodleToken.token)
    val privateToken =
      moodleToken.privatetoken ?: vault?.privateToken ?: throw ResponseStatusException(
        HttpStatus.CONFLICT,
        i18n(Message.ERROR_AUTH_TOKEN_MISSING),
      )

    val (cookie, sesskey, siteTimezone) =
      sessionService.establish(
        moodleToken.token,
        privateToken,
        moodleSiteInfo.userid,
        vault?.cookie,
      )

    val secret = secretService.resolve(moodleToken.token, moodleSiteInfo)
    val picture = resourceResolver.resolvePrivate(moodleSiteInfo.userpictureurl)

    val user = moodleSiteInfo.toUser(uid, moodleUser, picture, siteTimezone, requiresPassphrase = secret == null)
    userService.setVault(user, VaultDocument.Vault(cookie, privateToken), moodleToken.token)

    return Pair(user, Keyring(moodleToken.token, sesskey, secret))
  }

  /**
   * Authenticates a user with standard username and password credentials.
   *
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @return pair containing the authenticated [User] and session [Keyring].
   */
  fun login(
    username: String,
    password: String,
  ): Pair<User, Keyring> = establishSession(tokenClient.getToken(username, password))

  /**
   * Consumes and verifies the pending SSO passport associated with [token],
   * notifies [onSiteResolved] with the target Moodle [Site] before making outbound requests,
   * and establishes an authenticated Moodle session.
   *
   * @param token Base64 SSO payload received from Moodle's launch callback.
   * @param onSiteResolved callback invoked with the resolved target site URL so request context attributes can be bound.
   * @return pair containing the authenticated [User] and session [Keyring].
   */
  fun loginSso(
    token: String,
    onSiteResolved: (String) -> Unit,
  ): Pair<User, Keyring> =
    siteService.consumePassport(token).let { (site, moodleToken) ->
      onSiteResolved(site)
      establishSession(moodleToken)
    }

  /**
   * Clears the local HTTP cookie store without terminating the remote Moodle web session,
   * allowing the cached `MoodleSession` cookie in the vault to be reused across quick re-logins.
   */
  fun logout() = sessionService.clear()
}
