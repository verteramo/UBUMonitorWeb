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
 * Argument resolver for serializing [Map] or [Collection] of [Pair] parameters into PHP-style indexed associative HTTP request parameters.
 *
 * Entries whose key or value string representation is `null` or blank are omitted.
 *
 * @see PhpMap
 * @see HttpServiceArgumentResolver
 */
@Component
class PhpMapArgumentResolver : HttpServiceArgumentResolver {
  /**
   * Resolves a [PhpMap]-annotated parameter and appends its non-blank key-value entries to the HTTP request.
   *
   * @param argument [Map] or [Collection] of [Pair] instances received as the argument value.
   * @param parameter metadata for the intercepted method parameter.
   * @param requestValues mutable builder for the outgoing HTTP request.
   * @return `true` if the parameter was annotated with [PhpMap] and processed, `false` otherwise.
   * @throws IllegalArgumentException if the annotated argument is neither a [Map] nor a [Collection].
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter
      .getParameterAnnotation(PhpMap::class.java)
      ?.also {
        require(argument is Map<*, *> || argument is Collection<*>) {
          "Parameter '$parameter' annotated with @PhpMap must be a map or a collection of pairs."
        }
      }?.run { name.ifBlank { parameter.parameterName }?.let { Triple(it, keyName, valueName) } }
      ?.let { (paramName, keyName, valueName) ->
        when (argument) {
          is Map<*, *> -> argument.toList()
          is Collection<*> -> argument.filterIsInstance<Pair<*, *>>()
          else -> emptyList()
        }.forEachIndexed { index, (key, value) ->
          val itemKey = key?.toString()
          val itemValue = value?.toString()

          if (!itemKey.isNullOrBlank() && !itemValue.isNullOrBlank()) {
            val itemKeyName = "$paramName[$index][$keyName]"
            val itemValueName = "$paramName[$index][$valueName]"

            requestValues.addRequestParameter(itemKeyName, itemKey)
            requestValues.addRequestParameter(itemValueName, itemValue)
          }
        }

        true
      } ?: false
}
