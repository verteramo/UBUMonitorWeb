/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.system.ConversionExtensions.toZoneId
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.select
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.sesskey
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.siteTimezone
import es.ubu.lsi.ubumonitorweb.domain.Keyring
import es.ubu.lsi.ubumonitorweb.domain.Site
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreUserClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreWebserviceClient
import es.ubu.lsi.ubumonitorweb.moodle.client.LoginClient
import es.ubu.lsi.ubumonitorweb.moodle.client.ToolMobileClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSiteInfo
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.authentication.BadCredentialsException
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import org.springframework.web.service.registry.ImportHttpServices
import java.net.URI
import kotlin.io.encoding.Base64

/**
 * Service for authenticating users against Moodle endpoints and managing their session lifecycle.
 *
 * @param i18n internationalization service used to format error messages.
 * @param siteService service for resolving Moodle site configurations and consuming SSO passports.
 * @param userService service for persisting user records, encrypted vaults, and preferences.
 * @param cookieService service for managing HTTP session cookies across Moodle requests.
 * @param loginClient HTTP client for accessing Moodle login and web session pages.
 * @param coreUserClient HTTP client for querying Moodle user profiles.
 * @param toolMobileClient HTTP client for obtaining mobile autologin keys.
 * @param coreWebserviceClient HTTP client for retrieving Moodle site and session metadata.
 *
 * @see AuthController
 * @see SiteService
 * @see UserService
 * @see CookieService
 */
@Service
@Loggable
@ImportHttpServices(
  LoginClient::class,
  CoreUserClient::class,
  ToolMobileClient::class,
  CoreWebserviceClient::class,
)
class AuthService(
  private val i18n: I18nService,
  private val siteService: SiteService,
  private val userService: UserService,
  private val cookieService: CookieService,
  private val loginClient: LoginClient,
  private val coreUserClient: CoreUserClient,
  private val toolMobileClient: ToolMobileClient,
  private val coreWebserviceClient: CoreWebserviceClient,
  private val resourceResolver: ResourceResolver,
) {
  /**
   * Normalized lowercase email address of this Moodle user, or `null` if missing or blank.
   */
  private val MoodleUser.normalizedEmail: String?
    get() = email?.lowercase()?.trim()?.takeIf { it.isNotEmpty() }

  /**
   * Computes a deterministic hex-encoded SHA-256 identifier from normalized [email],
   * falling back to `siteUrl + userId` when [email] is blank or null.
   *
   * @param email normalized user email address, if available.
   * @param siteUrl base URL of the Moodle site.
   * @param userId numeric Moodle user identifier.
   * @return hex-encoded SHA-256 canonical user identifier.
   */
  private fun computeUid(
    email: String?,
    siteUrl: String,
    userId: Int,
  ): String = (email ?: "$siteUrl$userId").sha256().hexString

  /**
   * Throws an HTTP `409 Conflict` exception with the localized [message].
   *
   * @param message localization key identifying the conflict error description.
   * @return never returns normally; always throws [ResponseStatusException].
   */
  private fun conflict(message: Message): Nothing = throw ResponseStatusException(HttpStatus.CONFLICT, i18n(message))

  /**
   * Maps this site info payload alongside [uid], an optional [moodleUser] profile, and [siteTimezone]
   * into a domain user model.
   *
   * @param uid canonical SHA-256 user identifier.
   * @param moodleUser optional Moodle user profile providing email and preferred timezone.
   * @param siteTimezone raw timezone identifier scraped from the Moodle site, defaulting to `"UTC"` when null.
   * @return mapped domain [User] instance.
   */
  private fun MoodleSiteInfo.toUser(
    uid: String,
    moodleUser: MoodleUser?,
    siteTimezone: String?,
  ): User {
    val resolvedSiteTimezone = (siteTimezone ?: "UTC").toZoneId("UTC")
    return User(
      uid = uid,
      id = userid,
      email = moodleUser?.normalizedEmail,
      username = username,
      firstName = firstname,
      lastName = lastname,
      fullName = fullname,
      picture = resourceResolver.resolvePrivate(userpictureurl),
      language = lang,
      timezone = moodleUser?.timezone?.toZoneId(resolvedSiteTimezone.id) ?: resolvedSiteTimezone,
      isAdmin = userissiteadmin == true,
      siteUrl = siteurl,
      siteName = sitename,
      siteVersion = version,
      siteRelease = release,
      siteTimezone = resolvedSiteTimezone,
    )
  }

  /**
   * Retrieves a single Moodle user profile by its numeric identifier.
   *
   * @param token Moodle web service token.
   * @param id numeric Moodle user identifier.
   * @return matching [MoodleUser] profile, or `null` if not found.
   */
  private fun CoreUserClient.getUserById(
    token: String,
    id: Int,
  ): MoodleUser? = getUsersByField(token, "id", listOf(id)).firstOrNull()

  /**
   * Fetches the user edit profile page and verifies that an active Moodle web session is established.
   *
   * @return HTML response of the user edit form if authenticated, or `null` otherwise.
   */
  private fun LoginClient.fetchProfile(): ResponseEntity<String>? =
    getProfile().takeIf { it.select("body#page-user-edit").isNotEmpty() }

  /**
   * Verifies whether a cached Moodle session [cookie] is still valid by requesting the user edit page.
   *
   * @param cookie cached Moodle session cookie to test.
   * @return HTML response of the user edit form if the session is active, or `null` if expired.
   */
  private fun testlogin(cookie: UserEntity.Vault.Cookie): ResponseEntity<String>? =
    cookieService.run {
      clearStore()
      addCookie(cookie)
      loginClient.fetchProfile()
    }

  /**
   * Establishes a fresh Moodle web session using mobile autologin keys and retrieves the user edit page.
   *
   * @param token Moodle web service token.
   * @param privateToken Moodle private token required to request an autologin key.
   * @param userId numeric Moodle user identifier.
   * @return HTML response of the user edit form if autologin succeeded, or `null` otherwise.
   */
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
   * Resolves user and site metadata from [moodleToken], establishes an active Moodle web session
   * (`MoodleSession` and `sesskey`), and updates the encrypted user vault.
   *
   * @param moodleToken validated Moodle web service and private tokens.
   * @return pair containing the authenticated [User] and session [Keyring].
   * @throws ResponseStatusException with `409 Conflict` if required tokens, session cookies,
   * or `sesskey` cannot be resolved.
   */
  private fun establishSession(moodleToken: MoodleToken): Pair<User, Keyring> {
    val moodleSiteInfo = coreWebserviceClient.getSiteInfo(moodleToken.token)

    val moodleUser = coreUserClient.getUserById(moodleToken.token, moodleSiteInfo.userid)

    val uid = computeUid(moodleUser?.normalizedEmail, moodleSiteInfo.siteurl, moodleSiteInfo.userid)

    val vault = userService.getVault(uid, moodleToken.token)

    val privateToken = moodleToken.privatetoken ?: vault?.privateToken ?: conflict(Message.ERROR_AUTH_TOKEN_MISSING)

    val profile =
      vault?.cookie?.let(::testlogin) ?: autologin(moodleToken.token, privateToken, moodleSiteInfo.userid) ?: conflict(
        Message.ERROR_AUTH_LOGIN_FAILED,
      )

    val sesskey = profile.sesskey ?: conflict(Message.ERROR_AUTH_SESSKEY_MISSING)

    val cookie = cookieService.getCookie("MoodleSession") ?: conflict(Message.ERROR_AUTH_COOKIE_MISSING)

    val user = moodleSiteInfo.toUser(uid, moodleUser, profile.siteTimezone)

    userService.setVault(user, UserEntity.Vault(cookie, privateToken), moodleToken.token)

    return Pair(user, Keyring(moodleToken.token, sesskey))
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
  ): Pair<User, Keyring> = establishSession(loginClient.getToken(username, password))

  /**
   * Consumes the pending SSO passport associated with [token], verifies the Base64 payload signature,
   * notifies [onSiteResolved] with the target Moodle [Site] before making outbound requests,
   * and establishes an authenticated Moodle session.
   *
   * @param token Base64 SSO payload received from Moodle's launch callback.
   * @param onSiteResolved callback invoked with the resolved [Site] so request context attributes can be bound.
   * @return pair containing the authenticated [User] and session [Keyring].
   * @throws ResponseStatusException with `400 Bad Request` if the passport is missing/expired or [token] is malformed.
   * @throws BadCredentialsException if the decoded payload signature does not match the consumed passport.
   */
  fun loginSso(
    token: String,
    onSiteResolved: (String) -> Unit,
  ): Pair<User, Keyring> {
    val passport =
      siteService.consumePassport(token) ?: throw ResponseStatusException(
        HttpStatus.BAD_REQUEST,
        i18n(Message.ERROR_AUTH_PASSPORT_MISSING),
      )

    onSiteResolved(passport.site)

    /*
     * Moodle encodes the SSO launch token as `Base64("<signature>:::<token>[:::<privatetoken>]")`:
     * 1. Decode the Base64 payload into a UTF-8 string and split by `:::`.
     * 2. Extract the signature (`[0]`) and build the MoodleToken from the web service token (`[1]`) and optional private token (`[2]`).
     * 3. Verify that the payload signature matches the consumed passport signature before establishing the session.
     *
     * See: https://github.com/moodle/moodle/blob/main/public/admin/tool/mobile/launch.php#L100
     */
    return runCatching {
      Base64
        .decode(token)
        .decodeToString()
        .split(":::")
        .run { Pair(get(0), MoodleToken(get(1), getOrNull(2))) }
    }.getOrElse {
      throw ResponseStatusException(HttpStatus.BAD_REQUEST, i18n(Message.ERROR_AUTH_PASSPORT_INVALID))
    }.let { (signature, moodleToken) ->
      if (passport.signature != signature) {
        throw BadCredentialsException(i18n(Message.ERROR_AUTH_PASSPORT_INVALID))
      }

      establishSession(moodleToken)
    }
  }

  /**
   * Clears the local HTTP cookie store without terminating the remote Moodle web session,
   * allowing the cached `MoodleSession` cookie in the vault to be reused across quick re-logins.
   */
  fun logout() = cookieService.clearStore()
}
