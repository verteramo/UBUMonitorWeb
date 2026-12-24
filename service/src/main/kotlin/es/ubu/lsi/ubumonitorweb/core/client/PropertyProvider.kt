/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import es.ubu.lsi.ubumonitorweb.domain.Keyring
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.core.MethodParameter
import org.springframework.security.core.context.SecurityContextHolder
import java.lang.reflect.Method

/**
 * Contract for resolving dynamic client configuration properties.
 *
 * Provides a stateless functional abstraction for computing configuration values (such as
 * endpoints, headers, or parameters) required by outgoing HTTP requests. Concrete providers
 * receive the target method and its runtime arguments directly on each invocation.
 *
 * @param T type of the resolved property value.
 *
 * @see ClientProperties
 * @see ClientProcessor
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.ArgsProvider
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.FunctionProvider
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.PublicSiteUrlProvider
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.PrivateSiteUrlProvider
 * @see es.ubu.lsi.ubumonitorweb.core.client.provider.TokenProvider
 */
fun interface PropertyProvider<out T> {
  /**
   * Currently authenticated [User], or `null` if unauthenticated.
   */
  val user: User?
    get() = SecurityContextHolder.getContext().authentication?.principal as? User

  /**
   * Currently authenticated user [Keyring], or `null` if unavailable.
   */
  val keyring: Keyring?
    get() = SecurityContextHolder.getContext().authentication?.credentials as? Keyring

  /**
   * Resolves the configuration property value.
   *
   * @param method reflected target method.
   * @param params map pairing method parameter descriptors with their runtime arguments.
   * @return resolved value of type [T].
   */
  operator fun invoke(
    method: Method,
    params: Map<MethodParameter, Any?>,
  ): T
}
