/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb

import es.ubu.lsi.ubumonitorweb.core.system.NativeProxyHintsRegistrar
import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication
import org.springframework.context.annotation.ImportRuntimeHints

@SpringBootApplication(proxyBeanMethods = false)
@ImportRuntimeHints(NativeProxyHintsRegistrar::class)
class Application

fun main(args: Array<String>) {
  // Allow H2 AUTO_SERVER remote shutdown alias (TcpServer.stopServer) in dev profile
  val activeProfiles =
    System.getProperty("spring.profiles.active") ?: System.getenv("SPRING_PROFILES_ACTIVE") ?: ""
  if (activeProfiles.split(",").any { it.trim() == "dev" } &&
    System.getProperty("h2.allowedClasses") == null
  ) {
    System.setProperty("h2.allowedClasses", "org.h2.server.TcpServer")
  }

  runApplication<Application>(*args)
}
