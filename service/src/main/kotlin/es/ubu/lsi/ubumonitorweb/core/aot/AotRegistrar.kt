/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.aot

import org.springframework.aot.hint.BindingReflectionHintsRegistrar
import org.springframework.aot.hint.RuntimeHints
import org.springframework.aot.hint.RuntimeHintsRegistrar
import org.springframework.aot.hint.TypeReference
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider
import org.springframework.core.io.ClassPathResource
import org.springframework.core.type.filter.RegexPatternTypeFilter
import tools.jackson.databind.PropertyNamingStrategies
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.kotlinModule
import tools.jackson.module.kotlin.readValue
import java.util.regex.Pattern

/**
 * Runtime hints registrar for registering JDK dynamic proxies, reflection metadata,
 * serialization metadata, and classpath resources required by GraalVM native image compilation.
 *
 * @see RuntimeHintsRegistrar
 * @see AotProperties
 */
class AotRegistrar : RuntimeHintsRegistrar {
  /**
   * Constants used by [AotRegistrar].
   */
  companion object {
    /** Classpath resource file containing declarative AOT runtime hints. */
    const val RESOURCE = "aot.yaml"
  }

  /** Registrar used to generate full binding reflection hints for DTOs and domain models. */
  private val bindingRegistrar = BindingReflectionHintsRegistrar()

  /** Classpath scanner configured to match all candidate classes in target packages. */
  private val scanner =
    ClassPathScanningCandidateComponentProvider(false).apply {
      addIncludeFilter(RegexPatternTypeFilter(Pattern.compile(".*")))
    }

  /** Lazily parsed AOT hints configuration from [RESOURCE]. */
  private val properties: AotProperties by lazy {
    YAMLMapper
      .builder()
      .addModule(kotlinModule())
      .propertyNamingStrategy(PropertyNamingStrategies.KEBAB_CASE)
      .build()
      .let { mapper ->
        ClassPathResource(RESOURCE).inputStream.use { stream ->
          mapper.readValue<AotProperties>(stream)
        }
      }
  }

  /**
   * Registers dynamic proxy definitions, reflection rules, serialization rules, and resources for runtime-generated classes.
   *
   * @param hints central registry for AOT runtime hints.
   * @param classLoader application class loader, or `null` if using the default loader.
   */
  override fun registerHints(
    hints: RuntimeHints,
    classLoader: ClassLoader?,
  ) { // Classpath resources
    properties.resources.forEach { hints.resources().registerPattern(it) }

    // JDK dynamic proxies (each inner list is registered as a single composite proxy)
    properties.proxiedInterfaces.forEach { group ->
      hints.proxies().registerJdkProxy(*group.map { TypeReference.of(it) }.toTypedArray())
    }

    // Reflection types grouped by package
    properties.reflectionTypes.forEach { (pkg, groups) ->
      groups.forEach { group ->
        group.types.forEach { typeName ->
          hints.reflection().registerType(TypeReference.of("$pkg.$typeName")) { typeHint ->
            group.fields.forEach { fieldName -> typeHint.withField(fieldName) }

            if (group.members.isNotEmpty()) {
              typeHint.withMembers(*group.members.toTypedArray())
            }

            typeHint.withJavaSerialization(group.serialization)
          }
        }
      }
    }

    // Binding reflection metadata (scanned packages)
    properties.bindingPackages
      .flatMap { scanner.findCandidateComponents(it) }
      .mapNotNull { it.beanClassName }
      .map { Class.forName(it, false, classLoader) }
      .forEach { bindingRegistrar.registerReflectionHints(hints.reflection(), it) }
  }
}
