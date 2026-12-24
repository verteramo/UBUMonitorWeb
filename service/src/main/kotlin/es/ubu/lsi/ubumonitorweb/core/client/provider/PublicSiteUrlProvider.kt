/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.provider

import es.ubu.lsi.ubumonitorweb.core.client.PropertyProvider
import jakarta.servlet.http.HttpServletRequest
import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import java.lang.reflect.Method

/**
 * Resolves the target Moodle base URL from the current HTTP request attributes.
 *
 * @param request incoming HTTP servlet request.
 */
@Component
class PublicSiteUrlProvider(
  private val request: HttpServletRequest,
) : PropertyProvider<String?> {
  /**
   * Returns the site URL stored in [request] under [PublicSiteUrlProvider] class name, or `null` if absent.
   *
   * @param method target client method.
   * @param params method parameter descriptors mapped to runtime arguments.
   * @return Moodle site URL if present, or `null`.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): String? = request.getAttribute(PublicSiteUrlProvider::class.java.simpleName) as? String
}
