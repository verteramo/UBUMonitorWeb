/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

import es.ubu.lsi.ubumonitorweb.core.client.provider.FunctionProvider
import org.springframework.core.MethodParameter
import org.springframework.stereotype.Component
import org.springframework.web.service.invoker.HttpRequestValues
import org.springframework.web.service.invoker.HttpServiceArgumentResolver

/**
 * Argument resolver for wrapping a [Collection] of argument maps into a list of indexed request
 * envelopes (`index`, `methodname`, `args`) assigned as the outgoing request body.
 *
 * Each element in the collection receives its zero-based `index`, the `methodname` derived via
 * [FunctionProvider], and its corresponding `args` map. Body encoding (e.g., JSON) is delegated
 * to the configured client profile and HTTP message converters.
 *
 * @param functionProvider provider used to derive the Moodle web service function name.
 *
 * @see AjaxRequestCollection
 * @see FunctionProvider
 * @see HttpServiceArgumentResolver
 */
@Component
class AjaxRequestCollectionArgumentResolver(
  private val functionProvider: FunctionProvider,
) : HttpServiceArgumentResolver {
  private data class AjaxRequest(
    val index: Int,
    val methodname: String,
    val args: Map<*, *>,
  )

  /**
   * Resolves an [AjaxRequestCollection]-annotated parameter and assigns the resulting list of
   * request envelopes as the outgoing HTTP request body.
   *
   * @param argument [Collection] of argument maps received as the argument value.
   * @param parameter metadata for the intercepted method parameter.
   * @param requestValues mutable builder for the outgoing HTTP request.
   * @return `true` if the parameter was annotated with [AjaxRequestCollection] and processed, `false` otherwise.
   * @throws IllegalArgumentException if the annotated argument is not a [Collection] of [Map] instances.
   * @throws IllegalStateException if the target reflected method cannot be determined from [parameter].
   */
  override fun resolve(
    argument: Any?,
    parameter: MethodParameter,
    requestValues: HttpRequestValues.Builder,
  ): Boolean =
    parameter.getParameterAnnotation(AjaxRequestCollection::class.java)?.let {
      require(argument is Collection<*> && argument.all { it is Map<*, *> }) {
        "Parameter '$parameter' annotated with @AjaxRequestCollection must be a Collection>."
      }

      checkNotNull(parameter.method) {
        "Cannot resolve @AjaxRequestCollection on parameter '$parameter' without a target Method."
      }.let {
        functionProvider.invoke(it, emptyMap())
      }.let {
        argument.filterIsInstance<Map<*, *>>().mapIndexed { index, args -> AjaxRequest(index, it, args) }
      }.also {
        requestValues.setBodyValue(it)
      }.let {
        true
      }
    } ?: false
}
