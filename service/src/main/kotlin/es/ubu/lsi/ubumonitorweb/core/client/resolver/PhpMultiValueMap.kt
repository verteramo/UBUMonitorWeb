/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

/**
 * Annotation for specifying how a multi-value map parameter should be serialized for PHP backends.
 *
 * ```
 * @PhpMultiValueMap(parameterName = "filters")
 * mapOf("roles" to listOf(3, 5)) --> filters[roles][0]=3&filters[roles][1]=5
 * ```
 *
 * @property parameterName explicit HTTP parameter name (defaults to the annotated parameter's name if empty).
 *
 * @see PhpMultiValueMapArgumentResolver
 */
@Target(AnnotationTarget.VALUE_PARAMETER)
annotation class PhpMultiValueMap(
  val parameterName: String = "",
)
