/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.service.invoker.HttpServiceArgumentResolver

/**
 * Argument resolver for serializing [Map] parameters of [Collection] values into PHP-style multidimensional HTTP request parameters.
 *
 * Entries with a `null` or blank key, non-[Collection] values, and `null` collection elements are omitted.
 *
 * @see PhpMultiValueMap
 * @see HttpServiceArgumentResolver
 */
@Component
class PhpMultiValueMapArgumentResolver : HttpServiceArgumentResolver {
  /**
   * Resolves a [PhpMultiValueMap]-annotated parameter and appends its grouped collection elements to the HTTP request.
   *
   * @param argument [Map] associating keys with [Collection] values received as the argument value.
   * @param parameter metadata for the intercepted method parameter.
   * @param requestValues mutable builder for the outgoing HTTP request.
   * @return `true` if the parameter was annotated with [PhpMultiValueMap] and processed, `false` otherwise.
   * @throws IllegalArgumentException if the annotated argument is not a [Map].
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter
      .getParameterAnnotation(PhpMultiValueMap::class.java)
      ?.also {
        require(argument is Map<*, *>) {
          "Parameter '$parameter' annotated with @PhpMultiValueMap must be a MultiValueMap or a map of collections."
        }
      }?.run { name.ifBlank { parameter.parameterName } }
      ?.let { paramName ->
        when (argument) {
          is Map<*, *> -> {
            argument.forEach { (mapKey, list) ->
              val mapKeyString = mapKey?.toString()

              if (mapKeyString?.isNotBlank() == true && list is Collection<*>) {
                list.forEachIndexed { index, value ->
                  if (value != null) {
                    val itemKeyName = "$paramName[$mapKeyString][$index]"
                    requestValues.addRequestParameter(itemKeyName, value.toString())
                  }
                }
              }
            }
          }
        }

        true
      } ?: false
}
