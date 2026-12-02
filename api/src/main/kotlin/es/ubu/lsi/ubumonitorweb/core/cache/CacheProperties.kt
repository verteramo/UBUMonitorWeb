/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import org.springframework.boot.context.properties.ConfigurationProperties
import java.time.Duration

/**
 * Configuration properties governing in-memory Caffeine cache bounds and expiration.
 *
 * @property maximumSize maximum number of entries retained per cache region.
 * @property expireAfterAccess duration after last read or write before an entry expires.
 */
@ConfigurationProperties(prefix = "ubumonitor.cache")
data class CacheProperties(
  val maximumSize: Long = 500,
  val expireAfterAccess: Duration = Duration.ofMinutes(30),
)
