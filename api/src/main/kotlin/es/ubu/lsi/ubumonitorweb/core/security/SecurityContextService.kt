/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.domain.Keyring
import es.ubu.lsi.ubumonitorweb.domain.User
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.security.authentication.AbstractAuthenticationToken
import org.springframework.security.core.Authentication
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler
import org.springframework.security.web.context.SecurityContextRepository
import org.springframework.stereotype.Service

/**
 * Service for creating, persisting, and invalidating Spring Security contexts across HTTP sessions.
 *
 * @param securityContextRepository repository used to persist security contexts in the HTTP session.
 *
 * @see SecurityConfiguration
 * @see AuthController
 */
@Service
@Loggable(logArgs = false)
class SecurityContextService(
  private val securityContextRepository: SecurityContextRepository,
) {
  private val securityContextHolderStrategy = SecurityContextHolder.getContextHolderStrategy()
  private val logoutHandler = SecurityContextLogoutHandler()

  /**
   * Builds an authenticated [Authentication] token wrapping the [user] principal and [keyring] credentials.
   *
   * @param user authenticated domain user.
   * @param keyring session credentials containing the Moodle token and `sesskey`.
   * @return authenticated [Authentication] instance.
   */
  private fun getAuthentication(
    user: User,
    keyring: Keyring,
  ): Authentication =
    object : AbstractAuthenticationToken(emptyList()) {
      override fun getPrincipal() = user

      override fun getCredentials() = keyring

      override fun isAuthenticated() = true
    }

  /**
   * Creates a new security context for the authenticated [user] and persists it in the HTTP session.
   *
   * @param user authenticated domain user.
   * @param keyring session credentials containing the Moodle token and `sesskey`.
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to save the session context.
   */
  fun create(
    user: User,
    keyring: Keyring,
    request: HttpServletRequest,
    response: HttpServletResponse,
  ) = securityContextHolderStrategy
    .createEmptyContext()
    .apply { authentication = getAuthentication(user, keyring) }
    .apply { securityContextHolderStrategy.context = this }
    .run { securityContextRepository.saveContext(this, request, response) }

  /**
   * Invalidates the active HTTP session and clears the current security context.
   *
   * @param authentication active authentication token to log out.
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to clear session cookies.
   */
  fun destroy(
    authentication: Authentication,
    request: HttpServletRequest,
    response: HttpServletResponse,
  ) {
    logoutHandler.logout(request, response, authentication)
  }
}
