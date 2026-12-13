/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import org.springframework.cache.Cache
import org.springframework.cache.CacheManager
import org.springframework.cache.caffeine.CaffeineCache
import org.springframework.stereotype.Service

/**
 * Service for partitioned cache lookups, loading, and selective eviction using [CacheKey].
 *
 * @property cacheManager Spring cache manager providing registered caches.
 */
@Service
@Loggable
class CacheService(
  private val cacheManager: CacheManager,
) {
  /**
   * Resolves the cache named [cacheName] or fails if unconfigured.
   *
   * @param cacheName target cache name.
   * @return resolved Spring [Cache].
   */
  private fun requireCache(cacheName: String): Cache =
    requireNotNull(cacheManager.getCache(cacheName)) {
      "Cache '$cacheName' is not configured in CacheManager"
    }

  /**
   * Returns the cached value for [key] in [cacheName], or computes and stores it via [loader].
   *
   * @param T type of the cached value.
   * @param cacheName target cache name.
   * @param key composite partition and scope key.
   * @param loader supplier invoked on cache miss.
   * @return cached or loaded value.
   */
  private fun <T : Any> getOrLoad(
    cacheName: String,
    key: CacheKey,
    loader: () -> T,
  ): T =
    requireNotNull(requireCache(cacheName).get(key, loader)) {
      "Cache loader for '$cacheName' with key '$key' returned null"
    }

  /**
   * Removes every cached [CacheKey] entry matching [predicate] across all registered caches.
   *
   * @param predicate condition evaluated against each [CacheKey].
   */
  private fun removeMatching(predicate: (CacheKey) -> Boolean) {
    cacheManager.cacheNames.forEach { name ->
      val nativeCache = (cacheManager.getCache(name) as? CaffeineCache)?.nativeCache
      nativeCache?.asMap()?.keys?.removeIf { key -> key is CacheKey && predicate(key) }
    }
  }

  /**
   * Returns the cached value for [partition] and [scope] in [cacheName] if currently present, or `null` otherwise.
   *
   * @param T type of the cached value.
   * @param cacheName target cache name.
   * @param partition top-level isolation identifier.
   * @param scope secondary isolation identifier.
   * @return cached value if present, or `null` on miss.
   */
  fun <T : Any> getIfPresent(
    cacheName: String,
    partition: Any,
    scope: Any,
  ): T? {
    val nativeCache = (requireCache(cacheName) as? CaffeineCache)?.nativeCache
    @Suppress("UNCHECKED_CAST")
    return nativeCache?.getIfPresent(CacheKey(partition, scope)) as? T
  }

  /**
   * Returns a partition-level cached value for [partition] in [cacheName], loading it via [loader] on miss.
   *
   * @param T type of the cached value.
   * @param cacheName target cache name.
   * @param partition top-level isolation identifier.
   * @param loader supplier invoked on cache miss.
   * @return cached or loaded value.
   */
  fun <T : Any> getOrLoad(
    cacheName: String,
    partition: Any,
    loader: () -> T,
  ): T = getOrLoad(cacheName, CacheKey(partition), loader)

  /**
   * Returns a scoped cached value for [partition] and [scope] in [cacheName], loading it via [loader] on miss.
   *
   * @param T type of the cached value.
   * @param cacheName target cache name.
   * @param partition top-level isolation identifier.
   * @param scope secondary isolation identifier.
   * @param loader supplier invoked on cache miss.
   * @return cached or loaded value.
   */
  fun <T : Any> getOrLoad(
    cacheName: String,
    partition: Any,
    scope: Any,
    loader: () -> T,
  ): T = getOrLoad(cacheName, CacheKey(partition, scope), loader)

  /**
   * Evicts all cached entries belonging to [partition] across all caches.
   *
   * @param partition top-level isolation identifier.
   */
  fun evictPartition(partition: Any) {
    removeMatching { key -> key.partition == partition }
  }

  /**
   * Evicts all cached entries matching both [partition] and [scope], preserving partition-level entries.
   *
   * @param partition top-level isolation identifier.
   * @param scope secondary isolation identifier.
   */
  fun evictScope(
    partition: Any,
    scope: Any,
  ) {
    removeMatching { key -> key.partition == partition && key.scope == scope }
  }
}
