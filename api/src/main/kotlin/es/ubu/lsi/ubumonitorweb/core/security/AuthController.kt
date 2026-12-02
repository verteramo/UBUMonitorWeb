/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.cache.DatasetCacheService
import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.domain.SiteConfig
import es.ubu.lsi.ubumonitorweb.domain.User
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.Authentication
import org.springframework.security.web.authentication.preauth.PreAuthenticatedAuthenticationToken
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException

/**
 * REST controller for managing user authentication lifecycles and HTTP sessions.
 *
 * @param i18n internationalization service used to format error messages.
 * @param authService service for managing user authentication and Moodle session lifecycles.
 * @param siteService service for discovering Moodle site configurations and SSO passports.
 * @param securityContextService service for creating and destroying HTTP security contexts.
 * @param datasetCacheService service for evicting cached user datasets on logout.
 *
 * @see AuthService
 * @see SiteService
 * @see SecurityContextService
 * @see DatasetCacheService
 */
@RestController
@RequestMapping("/api/auth")
class AuthController(
  private val i18n: I18nService,
  private val authService: AuthService,
  private val siteService: SiteService,
  private val securityContextService: SecurityContextService,
  private val datasetCacheService: DatasetCacheService,
) {
  /**
   * Request payload for standard username and password authentication.
   *
   * @property username user identifier.
   * @property password user password.
   */
  data class CredentialsLoginRequest(
    val username: String,
    val password: String,
  )

  /**
   * Request payload for Single Sign-On (SSO) token authentication.
   *
   * @property token encoded primary SSO token received from the deep link.
   */
  data class SsoTokenLoginRequest(
    val token: String,
  )

  /**
   * Exposes the authentication configuration and supported methods for the target Moodle site.
   *
   * @return site discovery configuration, or `null` if unavailable.
   */
  @GetMapping("/discover")
  fun discover(): SiteConfig? = siteService.discover()

  /**
   * Authenticates a user with username and password credentials and establishes an HTTP session.
   *
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to persist the security context.
   * @param credentials username and password payload from the JSON request body.
   * @return authenticated user.
   */
  @PostMapping("/login")
  fun login(
    request: HttpServletRequest,
    response: HttpServletResponse,
    @RequestBody credentials: CredentialsLoginRequest,
  ): User =
    authService
      .authenticate(
        UsernamePasswordAuthenticationToken.unauthenticated(
          credentials.username,
          credentials.password,
        ),
      ).let { (user, keyring) ->
        securityContextService.create(user, keyring, request, response)
        user
      }

  /**
   * Authenticates a user with an SSO token and establishes an HTTP session.
   *
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to persist the security context.
   * @param ssoToken SSO token payload from the JSON request body.
   * @return authenticated user.
   */
  @PostMapping("/login-sso")
  fun login(
    request: HttpServletRequest,
    response: HttpServletResponse,
    @RequestBody ssoToken: SsoTokenLoginRequest,
  ): User {
    val passport =
      siteService.passport ?: throw ResponseStatusException(
        HttpStatus.BAD_REQUEST,
        i18n(Message.ERROR_AUTH_PASSPORT_MISSING),
      )

    request.setAttribute("Site", passport.url)

    val user =
      authService
        .authenticate(
          PreAuthenticatedAuthenticationToken(
            ssoToken.token,
            siteService.passport,
          ),
        ).let { (user, keyring) ->
          securityContextService.create(user, keyring, request, response)
          user
        }

    siteService.passport = null

    return user
  }

  /**
   * Evicts cached user datasets, clears the local cookie store, and invalidates the current
   * HTTP security context.
   *
   * @param authentication current authentication token, or `null` if already anonymous.
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to propagate cookie invalidation.
   */
  @GetMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun logout(
    authentication: Authentication?,
    request: HttpServletRequest,
    response: HttpServletResponse,
  ) {
    (authentication?.principal as? User)?.let { datasetCacheService.evictUser(it) }
    authService.logout()
    if (authentication != null) {
      securityContextService.destroy(authentication, request, response)
    }
  }
}
