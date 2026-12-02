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
 * Spring configuration enabling and customizing in-memory caching via Caffeine.
 *
 * Registers all [CacheRegion] entries and applies bounded eviction policies configured
 * through [CacheProperties].
 *
 * @param properties externalized cache sizing and expiration properties.
 * @see CacheProperties
 * @see CacheRegion
 * @see es.ubu.lsi.ubumonitorweb.core.config.DatasetCacheService
 */
@Configuration
@EnableCaching
@EnableConfigurationProperties(CacheProperties::class)
class CacheConfiguration(
  private val properties: CacheProperties,
) {
  /**
   * Creates and configures the application [CacheManager] backed by Caffeine using
   * all regions defined in [CacheRegion] and the bounds defined in [CacheProperties].
   *
   * @return configured [CaffeineCacheManager] instance.
   */
  @Bean
  fun cacheManager(): CacheManager =
    CaffeineCacheManager(*CacheRegion.entries.map { it.cacheName }.toTypedArray()).apply {
      setCaffeine(
        Caffeine.newBuilder().maximumSize(properties.maximumSize).expireAfterAccess(properties.expireAfterAccess),
      )
    }
}
