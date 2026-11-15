/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import org.springframework.web.service.annotation.HttpExchange

/**
 * Annotation for binding a declarative HTTP client interface or method to a configuration profile.
 *
 * Meta-annotated with [HttpExchange] so Spring's HTTP service infrastructure can intercept and
 * process annotated clients.
 *
 * YAML configuration:
 * ```yaml
 * clients:
 *   profiles:
 *     my-profile:
 *       site-url: { ... } # bean
 *       headers:
 *         Accept-Language: en
 *         Content-Type: application/x-www-form-urlencoded
 * ```
 *
 * Usage:
 * ```kotlin
 * @Client("my-profile")
 * interface MyClient
 * ```
 *
 * @property profileName the name of the configuration profile to bind to.
 *
 * @see ClientProcessor
 */
@Target(AnnotationTarget.CLASS, AnnotationTarget.FUNCTION)
@HttpExchange
annotation class Client(
  val profileName: String = "",
)
