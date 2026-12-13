/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.http.CacheControl
import java.time.Duration
import java.util.concurrent.TimeUnit

/**
 * Configuration properties for HTTP transport, headers, and client caching policies.
 *
 * @property cache client/WebView HTTP caching directives (`Cache-Control`).
 */
@ConfigurationProperties("umw.http")
data class HttpProperties(
  val cache: CacheProperties = CacheProperties(),
) {
  /**
   * Configuration properties for client/WebView HTTP caching directives (`Cache-Control`).
   *
   * @property maxAge maximum duration a response is considered fresh by the client cache.
   * @property isPrivate whether the response is intended for a single user (`private`) rather than shared caches (`public`).
   */
  data class CacheProperties(
    val maxAge: Duration = Duration.ofHours(1),
    val isPrivate: Boolean = true,
  ) {
    /**
     * Builds a Spring [CacheControl] header value configured according to these properties.
     *
     * @return configured [CacheControl] instance.
     */
    fun toCacheControl(): CacheControl =
      CacheControl.maxAge(maxAge.toSeconds(), TimeUnit.SECONDS).let { control ->
        if (isPrivate) control.cachePrivate() else control.cachePublic()
      }
  }
}
