/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.http.CacheControl
import java.io.File
import java.time.Duration
import java.util.concurrent.TimeUnit

/**
 * System configuration properties bound under the `umw.core.system` prefix.
 *
 * @property baseDirectory base directory used by the application to store local data.
 * @property settingsFileName file name for persisted application settings relative to [baseDirectory].
 * @property httpCache client/WebView HTTP caching directives (`Cache-Control`).
 */
@ConfigurationProperties("umw.core.system")
data class SystemProperties(
  val baseDirectory: File,
  val settingsFileName: String,
  val httpCache: HttpCacheProperties,
) {
  /**
   * Configuration properties for client/WebView HTTP caching directives (`Cache-Control`).
   *
   * @property maxAge maximum duration a response is considered fresh by the client cache.
   * @property private whether the response is intended for a single user (`private`) rather than shared caches (`public`).
   */
  data class HttpCacheProperties(
    val maxAge: Duration,
    val private: Boolean,
  ) {
    /**
     * Builds a Spring [CacheControl] header value configured according to these properties.
     *
     * @return configured [CacheControl] instance.
     */
    fun toCacheControl(): CacheControl =
      CacheControl.maxAge(maxAge.toSeconds(), TimeUnit.SECONDS).let { control ->
        if (private) control.cachePrivate() else control.cachePublic()
      }
  }
}
