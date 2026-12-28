/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import com.github.benmanes.caffeine.cache.Caffeine
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.cache.CacheManager
import org.springframework.cache.annotation.EnableCaching
import org.springframework.cache.caffeine.CaffeineCacheManager
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * Spring configuration enabling Caffeine-backed in-memory caching.
 *
 * @param properties cache sizing and expiration settings.
 */
@Configuration
@EnableCaching
@EnableConfigurationProperties(
  CacheProperties::class,
)
class CacheConfiguration(
  private val properties: CacheProperties,
) {
  /**
   * Creates the application [CacheManager] configured with [CacheProperties].
   *
   * @return configured [CaffeineCacheManager] instance.
   */
  @Bean
  fun cacheManager(): CacheManager =
    CaffeineCacheManager().apply {
      setCaffeine(
        Caffeine.newBuilder().maximumSize(properties.maxSize).expireAfterAccess(properties.ttl),
      )
    }
}
