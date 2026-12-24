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
 * @property reflectionTypes explicit reflection rules keyed by fully qualified class name.
 * @property reflectionPackages package-level reflection rules keyed by base package name.
 * @property bindingPackages packages scanned to register full Jackson/YAML/CSV binding reflection metadata.
 */
data class AotProperties(
  val resources: List<String> = emptyList(),
  val proxiedInterfaces: List<List<String>> = emptyList(),
  val reflectionTypes: Map<String, ReflectionTypeHint> = emptyMap(),
  val reflectionPackages: Map<String, ReflectionPackageHint> = emptyMap(),
  val bindingPackages: List<String> = emptyList(),
) {
  /**
   * Explicit reflection hint configuration for a single type.
   *
   * @property fields declared field names to expose for reflective access.
   * @property members member categories (constructors, methods, etc.) to enable for the type.
   */
  data class ReflectionTypeHint(
    val fields: List<String> = emptyList(),
    val members: List<MemberCategory> = emptyList(),
  )

  /**
   * Reflection hint configuration applied to classes discovered within a package.
   *
   * @property filter matching criteria that classes must satisfy for this rule to apply.
   * @property fields declared field names to expose for reflective access on matching classes.
   * @property members member categories (constructors, methods, etc.) to enable on matching classes.
   */
  data class ReflectionPackageHint(
    val filter: PackageFilter = PackageFilter(),
    val fields: List<String> = emptyList(),
    val members: List<MemberCategory> = emptyList(),
  )

  /**
   * Filtering criteria used to select candidate classes within a scanned package.
   *
   * @property namePattern optional regular expression that the fully qualified class name must match.
   * @property fields field names that a class must declare to match this rule; if empty, no field filtering is applied.
   */
  data class PackageFilter(
    val namePattern: Regex? = null,
    val fields: List<String> = emptyList(),
  )
}
