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
   * @throws IllegalArgumentException if the annotated argument is neither a [Map] nor a [Collection] of [Pair] instances.
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter.getParameterAnnotation(PhpMap::class.java)?.let { annotation ->
      require(argument is Map<*, *> || (argument is Collection<*> && argument.all { it is Pair<*, *> })) {
        "Parameter '$parameter' annotated with @PhpMap must be a Map<*, *> or a Collection<Pair<*, *>>."
      }

      annotation.parameterName.ifBlank { parameter.parameterName }?.let { parameterName ->
        buildList {
          when (argument) {
            is Map<*, *> -> addAll(argument.toList())
            is Collection<*> -> addAll(argument.filterIsInstance<Pair<*, *>>())
          }
        }.mapNotNull { (key, value) ->
          key?.toString()?.takeIf { it.isNotBlank() }?.let { keyString ->
            value?.toString()?.takeIf { it.isNotBlank() }?.let { valueString ->
              keyString to valueString
            }
          }
        }.forEachIndexed { index, (key, value) ->
          requestValues.addRequestParameter("$parameterName[$index][${annotation.keyName}]", key)
          requestValues.addRequestParameter("$parameterName[$index][${annotation.valueName}]", value)
        }

        true
      }
    } ?: false
}
