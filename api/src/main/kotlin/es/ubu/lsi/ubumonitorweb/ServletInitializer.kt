/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb

import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.boot.web.servlet.support.SpringBootServletInitializer

/**
 * Servlet initializer for configuring the Spring Boot application when deployed as a WAR package to an external servlet container.
 *
 * @see SpringBootServletInitializer
 * @see Application
 */
class ServletInitializer : SpringBootServletInitializer() {
  /**
   * Configures the application source using [Application].
   *
   * @param application builder for the Spring application.
   * @return configured [SpringApplicationBuilder] instance.
   */
  override fun configure(application: SpringApplicationBuilder): SpringApplicationBuilder =
    application.sources(Application::class.java)
}
