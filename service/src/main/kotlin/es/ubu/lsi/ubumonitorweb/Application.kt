/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb

import es.ubu.lsi.ubumonitorweb.core.aot.AotRegistrar
import es.ubu.lsi.ubumonitorweb.core.system.SystemFailure
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication
import org.springframework.context.annotation.ImportRuntimeHints

/**
 * Main Spring Boot application entry point for UBUMonitorWeb.
 */
@SpringBootApplication(proxyBeanMethods = false)
@ImportRuntimeHints(AotRegistrar::class)
class Application

/**
 * Launches the Spring Boot application with [SystemFailure] registered to intercept startup errors.
 *
 * @param args command-line arguments passed to the application.
 */
fun main(args: Array<String>) {
  runApplication<Application>(*args) { addListeners(SystemFailure) }
}
