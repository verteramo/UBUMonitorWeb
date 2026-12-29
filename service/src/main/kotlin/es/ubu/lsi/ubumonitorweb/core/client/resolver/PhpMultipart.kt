/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.resolver

/**
 * Annotation for serializing multipart parts (single or collection) for PHP backends.
 *
 * ```
 * @PhpMultipart(parameterName = "file")
 * listOf(resource1, resource2) --> file1=resource1&file2=resource2
 * ```
 *
 * @property parameterName explicit multipart part name or prefix (defaults to the annotated parameter's name if empty).
 *
 * @see PhpMultipartArgumentResolver
 */
@Target(AnnotationTarget.VALUE_PARAMETER)
annotation class PhpMultipart(
  val parameterName: String = "",
)
