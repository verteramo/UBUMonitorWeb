/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import jakarta.servlet.http.HttpServletRequest
import org.springframework.aop.SpringProxy
import org.springframework.aop.framework.Advised
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.RuntimeHints
import org.springframework.aot.hint.RuntimeHintsRegistrar
import org.springframework.aot.hint.TypeReference
import org.springframework.beans.factory.InitializingBean
import org.springframework.context.MessageSourceAware
import org.springframework.core.DecoratingProxy
import org.springframework.security.authentication.AuthenticationManager

/**
 * Runtime hints registrar for registering JDK dynamic proxies and reflection metadata required
 * by GraalVM native image compilation.
 *
 * @see RuntimeHintsRegistrar
 */
class NativeProxyHintsRegistrar : RuntimeHintsRegistrar {
  /**
   * Registers dynamic proxy definitions and reflection rules for runtime-generated classes.
   *
   * @param hints central registry for AOT runtime hints.
   * @param classLoader application class loader, or `null` if using the default loader.
   */
  override fun registerHints(
    hints: RuntimeHints,
    classLoader: ClassLoader?,
  ) {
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
    }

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
