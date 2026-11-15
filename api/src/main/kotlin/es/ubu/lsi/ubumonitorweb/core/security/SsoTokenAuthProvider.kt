/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.domain.Passport
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.security.authentication.AuthenticationProvider
import org.springframework.security.authentication.BadCredentialsException
import org.springframework.security.core.Authentication
import org.springframework.security.web.authentication.preauth.PreAuthenticatedAuthenticationToken
import org.springframework.security.web.authentication.preauth.PreAuthenticatedCredentialsNotFoundException
import org.springframework.stereotype.Component
import java.net.URLDecoder
import kotlin.io.encoding.Base64

/**
 * Authentication provider for validating Single Sign-On (SSO) tokens forwarded from the frontend.
 *
 * @param i18n internationalization service used to format error messages.
 *
 * @see AuthenticationProvider
 * @see AuthService
 * @see Passport
 */
@Component
class SsoTokenAuthProvider(
  private val i18n: I18nService,
) : AuthenticationProvider {
  private val logger = KotlinLogging.logger {}

  /**
   * Checks whether this provider supports the given [authentication] token type.
   *
   * @param authentication authentication token class to evaluate.
   * @return `true` if [authentication] is assignable to [PreAuthenticatedAuthenticationToken], `false` otherwise.
   */
  override fun supports(authentication: Class<*>): Boolean =
    PreAuthenticatedAuthenticationToken::class.java.isAssignableFrom(authentication)

  /**
   * Decodes the URL-encoded Base64 SSO payload, verifies its signature against the session [Passport],
   * and returns an authenticated token containing the extracted [MoodleToken].
   *
   * @param authentication pre-authenticated token holding the encoded SSO payload and [Passport].
   * @return authenticated token holding the extracted [MoodleToken] as credentials.
   * @throws PreAuthenticatedCredentialsNotFoundException if no [Passport] is present in [authentication].
   * @throws BadCredentialsException if the decoded payload signature does not match the [Passport].
   */
  override fun authenticate(authentication: Authentication): Authentication {
    logger.info { "Starting SSO token authentication" }

    val passport =
      authentication.credentials as Passport? ?: throw PreAuthenticatedCredentialsNotFoundException(
        i18n(Message.ERROR_AUTH_PASSPORT_MISSING),
      )

    val token = authentication.principal as String

    val (signature, moodleToken) =
      token
        .let { URLDecoder.decode(it, Charsets.UTF_8) }
        .let { Base64.decode(it).decodeToString() }
        .split(":::") // <signature>:::<token>[:::<privateToken>]
        .run { Pair(get(0), MoodleToken(get(1), getOrNull(2))) }

    if (passport.signature != signature) {
      throw BadCredentialsException(
        i18n(Message.ERROR_AUTH_PASSPORT_INVALID),
      )
    }

    return PreAuthenticatedAuthenticationToken("", moodleToken, emptyList())
  }
}
