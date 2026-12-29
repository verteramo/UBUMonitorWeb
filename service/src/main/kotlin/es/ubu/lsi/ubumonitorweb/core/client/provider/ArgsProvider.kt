/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.provider

import es.ubu.lsi.ubumonitorweb.core.client.ClientProcessor
import es.ubu.lsi.ubumonitorweb.core.client.ClientProcessor.Companion.httpParamName
import es.ubu.lsi.ubumonitorweb.core.client.PropertyProvider
import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import org.springframework.web.bind.annotation.CookieValue
import org.springframework.web.bind.annotation.RequestHeader
import java.lang.reflect.Method
import kotlin.reflect.KClass

/**
 * Provider for resolving the `args` payload map for Moodle's `/lib/ajax/service.php` endpoint.
 *
 * Extracts non-null method parameters that are neither [RequestHeader] nor [CookieValue].
 *
 * ```kotlin
 * @ClientProfile("public-ajax-client")
 * interface MyAjaxClient {
 *   @PostExchange
 *   fun myMethod(param1: Int, param2: String = "some value"): Any
 * }
 * ```
 *
 * Builds the `args` object expected by the Ajax service wrapper:
 *
 * ```json
 * [
 *   {
 *     "index": 0,
 *     "args": { "param1": 7, "param2": "some value" },  // <- Resolved by this provider
 *     "methodname": "my_ajax_my_method"                  // <- Resolved by FunctionProvider
 *   }
 * ]
 * ```
 *
 * The enclosing request structure is assembled by [ClientProcessor].
 *
 * @see PropertyProvider
 * @see FunctionProvider
 * @see ClientProcessor
 */
@Component
class ArgsProvider : PropertyProvider<Map<String, Any>> {
  /**
   * Checks whether this parameter is annotated with any of the specified [annotations].
   *
   * @param annotations annotation classes to inspect.
   * @return `true` if at least one annotation is present, `false` otherwise.
   */
  private fun MethodParameter.isAnnotatedWith(vararg annotations: KClass<out Annotation>): Boolean =
    annotations.any { hasParameterAnnotation(it.java) }

  /**
   * Resolves the argument map for the Ajax request, excluding header and cookie parameters
   * as well as `null` values.
   *
   * @param method reflected target method.
   * @param params map pairing method parameter descriptors with their runtime arguments.
   * @return map associating each parameter's HTTP name with its non-null runtime value.
   */
  override fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): Map<String, Any> =
    params
      .filterKeys { !it.isAnnotatedWith(RequestHeader::class, CookieValue::class) }
      .entries
      .mapNotNull { (param, value) -> param.httpParamName?.let { name -> value?.let { name to it } } }
      .toMap()
}
