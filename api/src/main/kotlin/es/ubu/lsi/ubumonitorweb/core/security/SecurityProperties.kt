/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.web.cors.CorsConfiguration
import java.time.Duration

/**
 * Configuration properties for security and SSO authentication lifecycles (`umw.security`).
 *
 * @property publicRoutes set of route patterns accessible without authentication.
 * @property passport settings governing pending SSO [es.ubu.lsi.ubumonitorweb.domain.Passport] storage.
 * @property cors path-mapped CORS rules registered on the security filter chain.
 */
@ConfigurationProperties(prefix = "umw.security")
data class SecurityProperties(
  val publicRoutes: Set<String> = emptySet(),
  val passport: PassportProperties = PassportProperties(),
  val cors: Map<String, CorsConfiguration> = emptyMap(),
) {
  /**
   * Configuration properties for pending SSO passports (`umw.security.passport`).
   *
   * @property maxSize maximum number of concurrent pending passports retained in memory.
   * @property ttl time-to-live before an unconsumed passport expires.
   */
  data class PassportProperties(
    val maxSize: Long = 1_000,
    val ttl: Duration = Duration.ofMinutes(15),
  )
}
