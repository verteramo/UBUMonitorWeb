/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.cache.CacheManager
import org.springframework.cache.caffeine.CaffeineCache
import org.springframework.stereotype.Service

/**
 * Service managing scoped invalidation of cached Moodle datasets per user or course.
 *
 * @param cacheManager Spring [CacheManager] backing registered [CacheRegion] caches.
 * @see CacheRegion
 * @see UserScopedKey
 * @see CourseScopedKey
 */
@Service
class DatasetCacheService(
  private val cacheManager: CacheManager,
) {
  /**
   * Evicts all cached datasets belonging to [courseId] for [user].
   *
   * @param user authenticated domain user.
   * @param courseId Moodle course identifier to invalidate.
   */
  fun evictCourse(
    user: User,
    courseId: Int,
  ) {
    CacheRegion.entries.filter { it.courseScoped }.forEach { region ->
      evictMatchingKeys(region.cacheName) { key ->
        key is CourseScopedKey && key.uid == user.uid && key.courseId == courseId
      }
    }
  }

  /**
   * Evicts all cached courses, badges, and course datasets belonging to [user].
   *
   * @param user authenticated domain user whose cache entries should be cleared.
   */
  fun evictUser(user: User) {
    CacheRegion.entries.forEach { region ->
      evictMatchingKeys(region.cacheName) { key ->
        key is UserScopedKey && key.uid == user.uid
      }
    }
  }

  private fun evictMatchingKeys(
    cacheName: String,
    predicate: (Any) -> Boolean,
  ) {
    val nativeCache = (cacheManager.getCache(cacheName) as? CaffeineCache)?.nativeCache ?: return
    nativeCache.asMap().keys.removeIf(predicate)
  }
}
