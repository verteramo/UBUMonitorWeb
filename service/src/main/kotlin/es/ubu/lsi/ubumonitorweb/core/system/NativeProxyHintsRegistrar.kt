/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import es.ubu.lsi.ubumonitorweb.domain.ProjectMetadata
import jakarta.servlet.http.HttpServletRequest
import org.springframework.aop.SpringProxy
import org.springframework.aop.framework.Advised
import org.springframework.aot.hint.BindingReflectionHintsRegistrar
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.RuntimeHints
import org.springframework.aot.hint.RuntimeHintsRegistrar
import org.springframework.aot.hint.TypeReference
import org.springframework.beans.factory.InitializingBean
import org.springframework.context.MessageSourceAware
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider
import org.springframework.core.DecoratingProxy
import org.springframework.core.type.filter.RegexPatternTypeFilter
import org.springframework.security.authentication.AuthenticationManager
import java.util.regex.Pattern

/**
 * Runtime hints registrar for registering JDK dynamic proxies, reflection metadata,
 * and classpath resources required by GraalVM native image compilation.
 *
 * @see RuntimeHintsRegistrar
 */
class NativeProxyHintsRegistrar : RuntimeHintsRegistrar {
  private val bindingRegistrar = BindingReflectionHintsRegistrar()

  /**
   * Registers dynamic proxy definitions, reflection rules, and resources for runtime-generated classes.
   *
   * @param hints central registry for AOT runtime hints.
   * @param classLoader application class loader, or `null` if using the default loader.
   */
  override fun registerHints(
    hints: RuntimeHints,
    classLoader: ClassLoader?,
  ) {
    /*
     * Register classpath resources required at runtime.
     */
    hints.resources().registerPattern("project.json")
    hints.resources().registerPattern("log-templates.yaml")

    /*
     * Register JDK dynamic proxies for interfaces required in the native binary.
     */
    hints.proxies().registerJdkProxy(HttpServletRequest::class.java)

    hints.proxies().registerJdkProxy(
      AuthenticationManager::class.java,
      MessageSourceAware::class.java,
      InitializingBean::class.java,
      SpringProxy::class.java,
      Advised::class.java,
      DecoratingProxy::class.java,
    )

    hints.reflection().let {
      it.registerType(
        TypeReference.of("kotlin.collections.EmptyMap"),
        MemberCategory.INVOKE_DECLARED_CONSTRUCTORS,
        MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS,
      )

      it.registerType(
        TypeReference.of("kotlin.collections.EmptyList"),
        MemberCategory.INVOKE_DECLARED_CONSTRUCTORS,
        MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS,
      )

      it.registerType(
        TypeReference.of("org.hibernate.dialect.H2Dialect"),
        MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS,
      )

      /*
       * Register Caffeine dynamically generated cache and node implementations with their static FACTORY field.
       */
      val caffeineGeneratedClasses =
        buildList {
          val cachePrefixes = listOf("SS", "PS", "PD", "FS", "FD", "WS", "WD", "WI")
          val nodePrefixes = listOf("PS", "PW", "PD", "WS", "WW", "WD")
          val flags =
            listOf("", "A", "W", "AW", "M", "MA", "MW", "MAW", "MS", "MSA", "MSW", "MSAW", "AMS", "WMS", "AWMS")

          for (prefix in cachePrefixes + nodePrefixes) {
            for (flag in flags) {
              add("com.github.benmanes.caffeine.cache.$prefix$flag")
            }
          }
        }.distinct()

      caffeineGeneratedClasses.forEach { className ->
        if (classLoader?.let { runCatching { Class.forName(className, false, it) }.isSuccess } != false) {
          it.registerType(TypeReference.of(className)) { typeHint ->
            typeHint.withField("FACTORY").withMembers(
              MemberCategory.INVOKE_DECLARED_CONSTRUCTORS,
              MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS,
            )
          }
        }
      }

      /*
       * Register full binding reflection metadata for Jackson/YAML/CSV DTOs, domain models, and payloads.
       */
      bindingRegistrar.registerReflectionHints(hints.reflection(), ProjectMetadata::class.java)

      val scanner =
        ClassPathScanningCandidateComponentProvider(false).apply {
          addIncludeFilter(RegexPatternTypeFilter(Pattern.compile(".*")))
        }

      val packagesToScan =
        listOf(
          "es.ubu.lsi.ubumonitorweb.moodle.dto",
          "es.ubu.lsi.ubumonitorweb.domain",
          "es.ubu.lsi.ubumonitorweb.core.security",
          "es.ubu.lsi.ubumonitorweb.core.client",
          "es.ubu.lsi.ubumonitorweb.core.logs",
        )

      packagesToScan
        .flatMap { scanner.findCandidateComponents(it) }
        .mapNotNull { it.beanClassName }
        .map { Class.forName(it, false, classLoader) }
        .forEach { bindingRegistrar.registerReflectionHints(hints.reflection(), it) }

      /*
       * Reflection rule for Springdoc's CGLIB proxy:
       * https://github.com/springdoc/springdoc-openapi/issues/3155
       * https://github.com/springdoc/springdoc-openapi/issues/3205
       */
      hints.reflection().registerType(
        TypeReference.of($$$"org.springdoc.core.providers.SpringWebProvider$$SpringCGLIB$$0"),
      ) { typeHint ->
        typeHint
          .withField($$"CGLIB$FACTORY_DATA")
          .withField($$"CGLIB$CALLBACK_FILTER")
          .withMembers(MemberCategory.INVOKE_DECLARED_METHODS)
      }
    }
  }
}
