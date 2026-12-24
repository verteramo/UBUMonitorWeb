/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.provider

import es.ubu.lsi.ubumonitorweb.core.client.ClientProcessor
import es.ubu.lsi.ubumonitorweb.core.client.PropertyProvider
import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import java.lang.reflect.Method

/**
 * Provider for resolving the Moodle web service token (`wstoken`) from the authenticated session context.
 *
 * @see PropertyProvider
 * @see ClientProcessor
 */
@Component
class TokenProvider : PropertyProvider<String?> {
  /**
   * Resolves the Moodle web service token from the current session's [keyring].
   *
   * @param method reflected target method.
   * @param params map pairing method parameter descriptors with their runtime arguments.
   * @return Moodle web service token, or `null` if unavailable.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): String? = keyring?.token
}
