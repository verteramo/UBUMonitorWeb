/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import java.time.Duration

/**
 * Configuration properties for HTTP clients.
 *
 * Bound to the `umw.clients` configuration prefix.
 *
 * During initialization, this class validates profile inheritance references so missing
 * parent profiles fail fast rather than silently misconfiguring clients at runtime.
 * See [ClientProcessor.process] for the runtime profile resolution counterpart.
 *
 * @property factory HTTP request factory configuration properties.
 * @property profiles named client profiles keyed by profile identifier.
 * @property serviceErrorMappings mapping from Moodle service error codes to HTTP status codes.
 * @property scrapingErrorMappings mapping from Moodle frontend HTTP error statuses to scraping error definitions.
 *
 * @see ClientConfiguration
 * @see ClientProcessor
 */
@ConfigurationProperties("umw.clients")
data class ClientProperties(
  val factory: FactoryProperties = FactoryProperties(),
  val profiles: Map<String, Profile> = emptyMap(),
  val serviceErrorMappings: Map<String, HttpStatus> = emptyMap(),
  val scrapingErrorMappings: Map<HttpStatus, ScrappingError> = emptyMap(),
) {
  /**
   * Configuration properties for a declarative HTTP client profile.
   *
   * Example YAML configuration:
   * ```yaml
   * clients:
   *   profiles:
   *     profile1:
   *       method: GET
   *       endpoint: /login/index.php
   *       site-url: es.ubu.lsi.ubumonitorweb.MySiteUrlProvider
   *       headers:
   *         Header1: value1
   *         Content-Type: application/x-www-form-urlencoded
   *       cookies:
   *         Cookie1: value1
   *       params:
   *         param1: value1
   *       providers:
   *         provided-value1:
   *           location: param
   *           bean: es.ubu.lsi.ubumonitorweb.MyValueProvider
   *       forward-headers:
   *         - Accept-Language
   * ```
   *
   * [ClientProcessor] intercepts the invocation and composes an outgoing request such as:
   * ```http
   * GET ${site-url}/login/index.php          // <-- Site URL resolved by the provider
   * Content-Type: application/x-www-form-urlencoded
   * Cookie: Cookie1=value1
   * Accept-Language: {...}                   // <-- Header value forwarded from the incoming request
   *
   * param1=value1&provided-value1={...}      // <-- Value resolved by the provider
   * ```
   *
   * @property inherit name of another profile from which properties are inherited.
   * @property method HTTP method for the request.
   * @property endpoint service path appended to the resolved site URL.
   * @property multiple whether a JSON request body should be wrapped in a singleton array (`[{...}]`).
   * @property siteUrlProvider [PropertyProvider] bean class that resolves the base site URL.
   * @property params static request parameters sent as-is without dynamic resolution.
   * @property headers static HTTP headers attached to the outgoing request.
   * @property cookies static cookies attached to the outgoing request.
   * @property providers dynamic property bindings resolved by [PropertyProvider] beans.
   * @property forwardHeaders header names forwarded from the incoming servlet request when present.
   *
   * @see ClientProcessor
   * @see PropertyProvider
   */
  data class Profile(
    val inherit: String = "",
    val method: HttpMethod? = null,
    val endpoint: String = "",
    val multiple: Boolean? = null,
    val siteUrlProvider: Class<out PropertyProvider<*>>? = null,
    val params: Map<String, Any?> = emptyMap(),
    val headers: Map<String, String> = emptyMap(),
    val cookies: Map<String, String> = emptyMap(),
    val providers: Map<String, Provider> = emptyMap(),
    val forwardHeaders: Set<String> = emptySet(),
  ) {
    /**
     * Configuration properties for a dynamic property provider binding.
     *
     * @property location target location in the outgoing request where the resolved value is injected.
     * @property bean [PropertyProvider] bean class responsible for resolving the value.
     */
    data class Provider(
      val location: Location,
      val bean: Class<out PropertyProvider<*>>,
    ) {
      /**
       * Target request locations where resolved provider values can be injected.
       */
      enum class Location {
        /**
         * Inject as a query or form/body parameter.
         */
        PARAM,

        /**
         * Inject as an HTTP header.
         */
        HEADER,

        /**
         * Inject as an HTTP cookie.
         */
        COOKIE,
      }
    }

    /**
     * Merges this profile with a [parent] profile.
     *
     * Blank strings fall back to parent values, sets are combined via union, and maps
     * are merged with child entries overriding parent entries.
     *
     * ```kotlin
     * val profile3 = profile1 merge profile2
     * ```
     *
     * @param parent parent profile to inherit properties from.
     * @return merged profile instance.
     */
    infix fun merge(parent: Profile) =
      Profile(
        inherit = inherit,
        method = method ?: parent.method ?: HttpMethod.GET,
        endpoint = endpoint.ifBlank { parent.endpoint },
        multiple = multiple ?: parent.multiple ?: false,
        siteUrlProvider = siteUrlProvider ?: parent.siteUrlProvider,
        params = parent.params + params,
        headers = parent.headers + headers,
        cookies = parent.cookies + cookies,
        providers = parent.providers + providers,
        forwardHeaders = parent.forwardHeaders union forwardHeaders,
      )
  }

  /**
   * Configuration properties for the underlying HTTP request factory.
   *
   * @property chunkSize chunk size in bytes for chunked transfer encoding.
   * @property readTimeout maximum read timeout between received data packets.
   * @property connectionTimeout maximum timeout for establishing a TCP connection.
   * @property sslTrustStrategy SSL/TLS certificate and hostname verification strategy.
   */
  data class FactoryProperties(
    val chunkSize: Int = 4096,
    val readTimeout: Duration = Duration.ofSeconds(15),
    val connectionTimeout: Duration = Duration.ofSeconds(3),
    val sslTrustStrategy: SslTrustStrategy = SslTrustStrategy.STRICT,
  ) {
    /**
     * SSL/TLS certificate and hostname verification strategies.
     */
    enum class SslTrustStrategy {
      /**
       * Enforces standard certificate chain and hostname verification.
       */
      STRICT,

      /**
       * Trusts all certificates and disables hostname verification.
       */
      TRUST_ALL,
    }
  }

  /**
   * Configuration properties for mapping HTML scraping error pages.
   *
   * @property status HTTP status code assigned to the thrown [ClientException].
   * @property detailSelector CSS selector used to extract the error message from the HTML DOM.
   */
  data class ScrappingError(
    val status: HttpStatus,
    val detailSelector: String,
  )

  /**
   * Resolves a profile by name, recursively merging inherited parent profiles.
   *
   * Allows looking up profiles using bracket notation (e.g., `clientProperties["profileName"]`).
   *
   * @param name profile identifier to look up.
   * @param visited profile names already traversed to prevent circular inheritance loops.
   * @return merged profile with its full inheritance hierarchy, or `null` if not found or cyclic.
   */
  operator fun get(
    name: String,
    visited: Set<String> = emptySet(),
  ): Profile? =
    name.takeUnless { it.isBlank() || it in visited }?.let { profiles[it] }?.let {
      get(it.inherit, visited + name)?.let { parent -> it merge parent } ?: it
    }

  init {
    /*
     * Validate profile inheritance references at application startup so missing parent
     * profiles fail fast rather than silently misconfiguring clients at runtime.
     *
     * See [ClientProcessor.process] for the runtime profile resolution counterpart.
     */
    profiles.forEach { (name, profile) ->
      profile.inherit.takeIf { it.isNotBlank() && it !in profiles }?.let { parent ->
        error("Profile '$name' inherits from '$parent', which does not exist.")
      }
    }
  }
}
