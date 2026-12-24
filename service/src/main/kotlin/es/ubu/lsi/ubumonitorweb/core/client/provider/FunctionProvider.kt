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
 * Provider for resolving Moodle web service function names according to the
 * [Moodle naming convention](https://docs.moodle.org/dev/Web_service_API_functions#Web_service_functions).
 *
 * For example:
 * ```kotlin
 * @ClientProfile("my-profile")
 * interface CoreUserClient {
 *   @PostExchange
 *   fun getUserPreferences(): Any
 * }
 * ```
 *
 * [ClientProcessor] uses this provider to transform `CoreUserClient.getUserPreferences` into
 * `core_user_get_user_preferences` and inject the resolved name into the outgoing request
 * (e.g., as `wsfunction` or `methodname`).
 *
 * @see PropertyProvider
 * @see ClientProcessor
 */
@Component
class FunctionProvider : PropertyProvider<String> {
  /**
   * Regular expression matching camelCase boundaries (lowercase-to-uppercase transitions).
   */
  private val regex = Regex("(?<=[a-z])(?=[A-Z])")

  /**
   * ClientProfile interface simple name without the `ClientProfile` suffix.
   */
  private val Class<*>.clientProfileName: String
    get() = simpleName.removeSuffix("Client")

  /**
   * Resolves the Moodle web service function name for the given [method].
   *
   * @param method reflected target method.
   * @param params map pairing method parameter descriptors with their runtime arguments.
   * @return resolved Moodle web service function name in `snake_case`.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): String = method.run { "${declaringClass.clientProfileName}_$name".replace(regex, "_").lowercase() }
}
