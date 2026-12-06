/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.cache.CacheService
import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.provider.PublicSiteUrlProvider
import es.ubu.lsi.ubumonitorweb.domain.Site
import es.ubu.lsi.ubumonitorweb.domain.User
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.security.core.Authentication
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for managing user authentication lifecycles and HTTP sessions.
 *
 * @property i18n internationalization service used to format error messages.
 * @property authService service for managing user authentication and Moodle session lifecycles.
 * @property siteService service for discovering Moodle site configurations and SSO passports.
 * @property securityContextService service for creating and destroying HTTP security contexts.
 * @property cacheService service for evicting cached user partitions on logout.
 *
 * @see AuthService
 * @see SiteService
 * @see SecurityContextService
 * @see CacheService
 */
@RestController
@RequestMapping("/auth")
class AuthController(
  private val i18n: I18nService,
  private val authService: AuthService,
  private val siteService: SiteService,
  private val securityContextService: SecurityContextService,
  private val cacheService: CacheService,
) {
  fun HttpServletRequest.setSite(site: String) {
    setAttribute(PublicSiteUrlProvider::class.java.simpleName, site)
  }

  /**
   * Exposes the authentication configuration and supported methods for the target Moodle site.
   *
   * @param request incoming HTTP servlet request.
   * @param site target Moodle site URL.
   * @return site discovery configuration, or `null` if unavailable.
   */
  @GetMapping("/discover")
  fun discover(
    request: HttpServletRequest,
    @RequestParam site: String,
  ): Site {
    request.setSite(site)
    return siteService.discover()
  }

  /**
   * Authenticates a user with username and password credentials and establishes an HTTP session.
   *
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to persist the security context.
   * @param site target Moodle site URL.
   * @param username Moodle account username.
   * @param password Moodle account password.
   * @return authenticated user.
   */
  @PostMapping("/login")
  fun login(
    request: HttpServletRequest,
    response: HttpServletResponse,
    @RequestParam site: String,
    @RequestParam username: String,
    @RequestParam password: String,
  ): User {
    request.setSite(site)

    return authService.login(username, password).let { (user, keyring) ->
      securityContextService.create(user, keyring, request, response)
      user
    }
  }

  /**
   * Authenticates a user with an SSO token and establishes an HTTP session.
   *
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response used to persist the security context.
   * @param token encoded primary SSO token received from the deep link.
   * @return authenticated user.
   */
  @PostMapping("/login-sso")
  fun loginSso(
    request: HttpServletRequest,
    response: HttpServletResponse,
    @RequestParam token: String,
  ): User =
    authService.loginSso(token) { site -> request.setSite(site) }.let { (user, keyring) ->
      securityContextService.create(user, keyring, request, response)
      user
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
    authService.logout()

    if (authentication != null) {
      (authentication.principal as? User)?.let { cacheService.evictPartition(it.uid) }
      securityContextService.destroy(authentication, request, response)
    }
  }
}
