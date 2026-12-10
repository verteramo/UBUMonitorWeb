/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import org.springframework.web.service.annotation.HttpExchange

/**
 * Binds a declarative HTTP client interface or method to a configuration profile
 * defined under `umw.clients.profiles`.
 *
 * @property profileName name of the configuration profile to apply.
 */
@Target(AnnotationTarget.CLASS, AnnotationTarget.FUNCTION)
@HttpExchange
annotation class ClientProfile(
  val profileName: String = "",
)
