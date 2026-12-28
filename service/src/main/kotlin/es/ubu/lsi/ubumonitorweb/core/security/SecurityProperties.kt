/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.web.cors.CorsConfiguration

/**
 * Configuration properties for HTTP security and CORS (`umw.core.security`).
 *
 * @property publicRoutes grouped route patterns accessible without authentication, merged across active profiles.
 * @property cors path-mapped CORS rules registered on the security filter chain.
 */
@ConfigurationProperties("umw.core.security")
data class SecurityProperties(
  val publicRoutes: Map<String, Set<String>> = emptyMap(),
  val cors: Map<String, CorsConfiguration> = emptyMap(),
)
