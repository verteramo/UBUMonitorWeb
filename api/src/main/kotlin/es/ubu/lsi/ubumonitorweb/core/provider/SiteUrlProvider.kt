/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.provider

import es.ubu.lsi.ubumonitorweb.core.client.ClientProcessor
import es.ubu.lsi.ubumonitorweb.core.client.PropertyProvider
import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import es.ubu.lsi.ubumonitorweb.core.system.SystemProperties
import jakarta.servlet.http.HttpServletRequest
import org.springframework.core.MethodParameter
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Component
import org.springframework.util.AntPathMatcher
import org.springframework.web.server.ResponseStatusException
import java.lang.reflect.Method

/**
 * Provider for resolving the target Moodle site URL from either the incoming HTTP request header
 * or request attributes (for public routes) or the authenticated user's session context (for protected routes).
 *
 * @param i18n internationalization service used to format error messages.
 * @param request current HTTP servlet request.
 * @param properties system configuration properties defining public routes.
 *
 * @see PropertyProvider
 * @see ClientProcessor
 * @see SystemProperties
 */
@Component
class SiteUrlProvider(
  private val i18n: I18nService,
  private val request: HttpServletRequest,
  private val properties: SystemProperties,
) : PropertyProvider<String> {
  /**
   * Ant-style path matcher used to evaluate public route patterns.
   */
  private val pathMatcher = AntPathMatcher()

  /**
   * HTTP header name carrying the target Moodle site URL on public requests.
   */
  private val header = "Moodle-Site"

  /**
   * Whether the current request URI matches any configured public route pattern.
   */
  private val isPublicRoute: Boolean
    get() = properties.publicRoutes.any { pathMatcher.match(it, request.requestURI) }

  /**
   * Non-blank Moodle site URL extracted from the [header] request header, or `null` if absent.
   */
  private val siteUrlHeader: String?
    get() = request.getHeader(header)?.takeIf { it.isNotBlank() }

  /**
   * Non-blank Moodle site URL extracted from the request attribute `"Site"`, or `null` if absent.
   */
  private val siteUrlAttribute: String?
    get() = request.getAttribute("Site")?.toString()?.takeIf { it.isNotBlank() }

  /**
   * Resolves the Moodle site URL for the current request context.
   *
   * Reads the URL from the `Moodle-Site` header or request attributes when accessing a public route,
   * or retrieves it from the authenticated user's profile otherwise.
   *
   * @param method reflected target method.
   * @param params map pairing method parameter descriptors with their runtime arguments.
   * @return resolved Moodle site URL.
   * @throws ResponseStatusException with [HttpStatus.BAD_REQUEST] if the site URL cannot be resolved.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): String =
    (if (isPublicRoute) siteUrlHeader ?: siteUrlAttribute else user?.siteUrl)
      ?: throw ResponseStatusException(HttpStatus.BAD_REQUEST, i18n(Message.ERROR_HTTP_HEADER_MISSING, header))
}
