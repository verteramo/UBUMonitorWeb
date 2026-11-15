/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.moodle.client.CoreWebserviceClient
import es.ubu.lsi.ubumonitorweb.moodle.client.LoginClient
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.security.authentication.AuthenticationProvider
import org.springframework.security.authentication.AuthenticationServiceException
import org.springframework.security.authentication.BadCredentialsException
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.Authentication
import org.springframework.stereotype.Component
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Authentication provider for validating Moodle username and password credentials.
 *
 * @param loginClient HTTP client for Moodle login endpoints.
 *
 * @see AuthenticationProvider
 * @see AuthService
 * @see LoginClient
 */
@Component
@ImportHttpServices(LoginClient::class, CoreWebserviceClient::class)
class CredentialsAuthProvider(
  private val loginClient: LoginClient,
) : AuthenticationProvider {
  private val logger = KotlinLogging.logger {}

  /**
   * Checks whether this provider supports the given [authentication] token type.
   *
   * @param authentication authentication token class to evaluate.
   * @return `true` if [authentication] is assignable to [UsernamePasswordAuthenticationToken], `false` otherwise.
   */
  override fun supports(authentication: Class<*>): Boolean =
    UsernamePasswordAuthenticationToken::class.java.isAssignableFrom(authentication)

  /**
   * Authenticates the user's username and password against Moodle and returns a token containing the [MoodleToken].
   *
   * @param authentication unauthenticated token containing username and password.
   * @return authenticated token holding the resolved [es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleToken] as credentials.
   * @throws AuthenticationServiceException if required login elements such as `logintoken` or `sesskey` are missing.
   * @throws BadCredentialsException if the provided credentials are invalid.
   */
  override fun authenticate(authentication: Authentication): Authentication? {
    logger.info { "Starting credentials authentication" }

    val username = authentication.name
    val password = authentication.credentials.toString()
    val moodleToken = loginClient.getToken(username, password)

    return UsernamePasswordAuthenticationToken("", moodleToken, emptyList())
  }
}
