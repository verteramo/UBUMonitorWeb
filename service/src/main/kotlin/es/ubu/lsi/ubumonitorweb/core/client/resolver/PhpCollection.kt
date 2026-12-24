/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

/**
 * Annotation for specifying how a collection parameter should be serialized for PHP backends.
 *
 * ```
 * @PhpCollection(name = "status")
 * listOf("active", "pending") --> status[0]=active&status[1]=pending
 * ```
 *
 * @property name explicit HTTP parameter name (defaults to the annotated parameter's name if empty).
 *
 * @see PhpCollectionArgumentResolver
 */
@Target(AnnotationTarget.VALUE_PARAMETER)
annotation class PhpCollection(
  val name: String = "",
)
