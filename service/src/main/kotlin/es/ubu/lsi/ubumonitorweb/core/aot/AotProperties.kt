/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.aot

import org.springframework.aot.hint.MemberCategory

/**
 * Strongly-typed representation of GraalVM native image AOT hints loaded from `aot.yaml`.
 *
 * @property resources classpath resource patterns to include in the native binary.
 * @property proxiedInterfaces groups of interface names, where each group defines a single composite JDK dynamic proxy.
 * @property reflectionTypes reflection hint groups keyed by base package name.
 * @property bindingPackages packages scanned to register full Jackson/YAML/CSV binding reflection metadata.
 */
data class AotProperties(
  val resources: List<String> = emptyList(),
  val proxiedInterfaces: List<List<String>> = emptyList(),
  val reflectionTypes: Map<String, List<ReflectionTypeGroup>> = emptyMap(),
  val bindingPackages: List<String> = emptyList(),
) {
  /**
   * Reflection hint configuration applied to one or more types inside a package.
   *
   * @property types simple or nested class names relative to the package key.
   * @property fields declared field names to expose for reflective access.
   * @property members member categories (constructors, methods, etc.) to enable on each type.
   * @property serialization whether to also register the types for Java serialization.
   */
  data class ReflectionTypeGroup(
    val types: List<String> = emptyList(),
    val fields: List<String> = emptyList(),
    val members: List<MemberCategory> = emptyList(),
    val serialization: Boolean = false,
  )
}
