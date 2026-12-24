/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

import org.springframework.core.MethodParameter
import org.springframework.core.io.Resource
import org.springframework.http.HttpEntity
import org.springframework.stereotype.Component
import org.springframework.web.multipart.MultipartFile
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.service.invoker.HttpServiceArgumentResolver

/**
 * Argument resolver for serializing [Resource], [MultipartFile], [HttpEntity], or a [Collection] / [Map]
 * of them into PHP-compatible multipart request parts.
 *
 * - Single part: `<name>=<part>`
 * - Collection: `<name>1=<part1>`, `<name>2=<part2>`, ...
 * - Map: `<key>=<part>`
 *
 * @see PhpMultipart
 * @see HttpServiceArgumentResolver
 */
@Component
class PhpMultipartArgumentResolver : HttpServiceArgumentResolver {
  /**
   * Resolves a [PhpMultipart]-annotated parameter and appends its part(s) to the HTTP request.
   *
   * @param argument a single part, a [Collection] of parts, or a [Map] of part names to parts.
   * @param parameter metadata for the intercepted method parameter.
   * @param requestValues mutable builder for the outgoing HTTP request.
   * @return `true` if the parameter was annotated with [PhpMultipart] and processed, `false` otherwise.
   * @throws IllegalArgumentException if the annotated argument is not a supported multipart type.
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter
      .getParameterAnnotation(PhpMultipart::class.java)
      ?.also {
        require(
          argument is Resource || argument is MultipartFile || argument is HttpEntity<*> || argument is Collection<*> ||
            argument is Map<*, *>,
        ) {
          "Parameter '$parameter' annotated with @PhpMultipart must be a Resource, MultipartFile, HttpEntity, Collection, or Map."
        }
      }?.run { name.ifBlank { parameter.parameterName } }
      ?.let { paramName ->
        when (argument) {
          is Collection<*> -> {
            argument.filterNotNull().forEachIndexed { index, part ->
              requestValues.addRequestPart("$paramName${index + 1}", part)
            }
          }

          is Map<*, *> -> {
            argument.forEach { (key, value) ->
              val keyString = key?.toString()

              if (!keyString.isNullOrBlank() && value != null) {
                requestValues.addRequestPart(keyString, value)
              }
            }
          }

          is Resource, is MultipartFile, is HttpEntity<*> -> {
            requestValues.addRequestPart(paramName, argument)
          }
        }

        true
      } ?: false
}
