/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.resolver

import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.service.invoker.HttpServiceArgumentResolver

/**
 * Argument resolver for serializing [Collection] parameters into PHP-style indexed HTTP request parameters.
 *
 * Elements whose string representation is `null` or blank are omitted.
 *
 * @see PhpCollection
 * @see HttpServiceArgumentResolver
 */
@Component
class PhpCollectionArgumentResolver : HttpServiceArgumentResolver {
  /**
   * Resolves a [PhpCollection]-annotated parameter and appends its non-blank elements to the HTTP request.
   *
   * @param argument [Collection] received as the argument value.
   * @param parameter metadata for the intercepted method parameter.
   * @param requestValues mutable builder for the outgoing HTTP request.
   * @return `true` if the parameter was annotated with [PhpCollection] and processed, `false` otherwise.
   * @throws IllegalArgumentException if the annotated argument is not a [Collection].
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter
      .getParameterAnnotation(PhpCollection::class.java)
      ?.run { name.ifBlank { parameter.parameterName } }
      ?.let { name ->
        require(argument is Collection<*>) {
          "Parameter '$parameter' annotated with @PhpCollection must be a Collection."
        }

        argument.forEachIndexed { index, value ->
          val stringValue = value?.toString()

          if (!stringValue.isNullOrBlank()) {
            requestValues.addRequestParameter("$name[$index]", stringValue)
          }
        }

        true
      } ?: false
}
