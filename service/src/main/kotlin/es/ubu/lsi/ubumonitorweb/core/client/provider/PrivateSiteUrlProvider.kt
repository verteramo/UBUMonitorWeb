/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.provider

import es.ubu.lsi.ubumonitorweb.core.client.PropertyProvider
import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import java.lang.reflect.Method

/**
 * Resolves the target Moodle base URL from the active user session.
 */
@Component
class PrivateSiteUrlProvider : PropertyProvider<String?> {
  /**
   * Returns the authenticated user's Moodle site URL, or `null` when unauthenticated.
   *
   * @param method target client method.
   * @param params method parameter descriptors mapped to runtime arguments.
   * @return Moodle site URL if available, or `null`.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): String? = user?.siteUrl
}
