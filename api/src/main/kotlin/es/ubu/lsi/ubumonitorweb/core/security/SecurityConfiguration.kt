/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.system.SystemProperties
import jakarta.servlet.DispatcherType
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.authentication.AuthenticationProvider
import org.springframework.security.authentication.ProviderManager
import org.springframework.security.config.Customizer
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.context.SecurityContextRepository
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource

/**
 * Configuration for defining web security filter chains, authentication managers, and HTTP access rules.
 *
 * @param properties system configuration properties defining public routes.
 *
 * @see SystemProperties
 * @see ProblemDetailAuthEntryPoint
 */
@Configuration
@EnableWebSecurity
class SecurityConfiguration(
  private val properties: SystemProperties,
) {
  /**
   * Bean for persisting security contexts across HTTP sessions.
   *
   * @return HTTP session-backed [SecurityContextRepository].
   */
  @Bean
  fun securityContextRepository(): SecurityContextRepository = HttpSessionSecurityContextRepository()

  /**
   * Bean for orchestrating registered [AuthenticationProvider] instances while preserving credentials.
   *
   * @param providers list of authentication providers registered in the application context.
   * @return configured [ProviderManager].
   */
  @Bean
  fun providerManager(providers: List<AuthenticationProvider>) =
    ProviderManager(providers).apply { isEraseCredentialsAfterAuthentication = false }

  /**
   * Bean for configuring the HTTP [SecurityFilterChain], route authorization rules, and exception handling.
   *
   * @param security HTTP security builder.
   * @param problemDetailAuthEntryPoint entry point rendering `401 Unauthorized` responses as [ProblemDetail].
   * @return assembled [SecurityFilterChain].
   */
  @Bean
  fun securityFilterChain(
    security: HttpSecurity,
    problemDetailAuthEntryPoint: ProblemDetailAuthEntryPoint,
  ): SecurityFilterChain =
    security
      .cors(Customizer.withDefaults())
      .csrf {
        it.disable()
      }.authorizeHttpRequests {
        /*
         * Permit the standard '/error' dispatcher route and all routes configured under 'public-routes'.
         */
        it.dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
        it.requestMatchers(*properties.publicRoutes.toTypedArray()).permitAll()
        it.anyRequest().authenticated()
      }.exceptionHandling {
        /*
         * Override Spring Boot's default Http403ForbiddenEntryPoint so unauthenticated requests
         * receive a structured '401 Unauthorized' ProblemDetail response instead of 403.
         */
        it.authenticationEntryPoint(problemDetailAuthEntryPoint)
      }.build()

  @Bean
  fun corsConfigurationSource(): CorsConfigurationSource {
    val config =
      CorsConfiguration().apply {
        allowedOrigins =
          listOf(
            "http://tauri.localhost",
            "tauri://localhost",
            "http://localhost:4200",
          )
        allowedMethods = listOf("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS")
        allowedHeaders = listOf("*")
        allowCredentials = true
      }

    return UrlBasedCorsConfigurationSource().apply {
      registerCorsConfiguration("/api/**", config)
    }
  }
}
