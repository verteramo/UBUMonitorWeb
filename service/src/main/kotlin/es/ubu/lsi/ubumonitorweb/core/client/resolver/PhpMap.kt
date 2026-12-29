/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

/**
 * Annotation for specifying how a map parameter should be serialized for PHP backends.
 *
 * ```
 * @PhpMap(parameterName = "criteria")
 * mapOf("email" to "admin@ubu.es") --> criteria[0][key]=email&criteria[0][value]=admin@ubu.es
 * ```
 *
 * @property parameterName explicit HTTP parameter name (defaults to the annotated parameter's name if empty).
 * @property keyName field name holding each entry's key in the serialized query.
 * @property valueName field name holding each entry's value in the serialized query.
 *
 * @see PhpMapArgumentResolver
 */
@Target(AnnotationTarget.VALUE_PARAMETER)
annotation class PhpMap(
  val parameterName: String = "",
  val keyName: String = "key",
  val valueName: String = "value",
)
