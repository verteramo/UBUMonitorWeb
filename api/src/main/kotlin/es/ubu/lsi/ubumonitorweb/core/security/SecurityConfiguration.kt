/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import jakarta.servlet.DispatcherType
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.config.Customizer.withDefaults
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.context.SecurityContextRepository
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource

/**
 * Configuration for defining web security filter chains, session repositories, and HTTP access rules.
 *
 * @param properties security configuration properties defining public routes, CORS rules, and passport storage.
 *
 * @see SecurityProperties
 * @see ProblemDetailAuthEntryPoint
 */
@Configuration
@EnableWebSecurity
@EnableConfigurationProperties(SecurityProperties::class)
class SecurityConfiguration(
  private val properties: SecurityProperties,
) {
  /**
   * Bean for persisting security contexts across HTTP sessions.
   *
   * @return HTTP session-backed [SecurityContextRepository].
   */
  @Bean
  fun securityContextRepository(): SecurityContextRepository = HttpSessionSecurityContextRepository()

  /**
   * Bean for configuring the HTTP [SecurityFilterChain], route authorization rules, and exception handling.
   *
   * @param security HTTP security builder.
   * @param problemDetailAuthEntryPoint entry point rendering `401 Unauthorized` responses as [org.springframework.http.ProblemDetail].
   * @return assembled [SecurityFilterChain].
   */
  @Bean
  fun securityFilterChain(
    security: HttpSecurity,
    problemDetailAuthEntryPoint: ProblemDetailAuthEntryPoint,
  ): SecurityFilterChain =
    security
      .cors(withDefaults())
      .csrf { it.disable() }
      .authorizeHttpRequests {
        it.dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
        it.requestMatchers(*properties.publicRoutes.toTypedArray()).permitAll()
        it.anyRequest().authenticated()
      }.exceptionHandling {
        it.authenticationEntryPoint(problemDetailAuthEntryPoint)
      }.build()

  /**
   * Bean for configuring CORS rules from [SecurityProperties.cors].
   *
   * @return configured [CorsConfigurationSource].
   */
  @Bean
  fun corsConfigurationSource(): CorsConfigurationSource =
    UrlBasedCorsConfigurationSource().apply { setCorsConfigurations(properties.cors) }
}
