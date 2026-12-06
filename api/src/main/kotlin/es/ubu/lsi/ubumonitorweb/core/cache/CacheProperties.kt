/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import org.springframework.boot.context.properties.ConfigurationProperties
import java.time.Duration

/**
 * Configuration properties for Caffeine cache bounds and expiration.
 *
 * @property maxSize maximum number of entries per cache region.
 * @property ttl time-to-live after last access before an entry expires.
 */
@ConfigurationProperties("umw.cache")
data class CacheProperties(
  val maxSize: Long = 500,
  val ttl: Duration = Duration.ofMinutes(30),
)
