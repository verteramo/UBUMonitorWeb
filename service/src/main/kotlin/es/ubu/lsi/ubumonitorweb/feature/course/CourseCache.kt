/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.cache.CacheService
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.CourseDataset
import org.springframework.stereotype.Component

/**
 * Component encapsulating partitioned cache operations and eviction for courses and course datasets.
 *
 * @property cacheService underlying cache service managing partitioned lookups and eviction.
 *
 * @see CourseService
 * @see SnapshotService
 */
@Component
class CourseCache(
  private val cacheService: CacheService,
) {
  companion object {
    private const val COURSES_CACHE = "courses"
    private const val COURSE_CACHE = "course"
  }

  /**
   * Retrieves cached courses for [uid] or loads them via [loader] on a cache miss.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param loader supplier invoked when the course list is not cached.
   * @return cached or freshly loaded list of [Course] items.
   */
  fun getOrLoadCourses(
    uid: String,
    loader: () -> List<Course>,
  ): List<Course> = cacheService.getOrLoad(COURSES_CACHE, uid, loader)

  /**
   * Evicts the cached course list for [uid].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   */
  fun evictCourses(uid: String) {
    cacheService.evictScope(uid, COURSES_CACHE)
  }

  /**
   * Evicts all cached courses and course datasets belonging to the user partition [uid].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   */
  fun evictAll(uid: String) {
    cacheService.evictPartition(uid)
  }

  /**
   * Returns the cached [CourseDataset] for [courseId] under [uid] if present.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param courseId Moodle course identifier.
   * @return cached [CourseDataset], or `null` if not present.
   */
  fun getCourseIfPresent(
    uid: String,
    courseId: Int,
  ): CourseDataset? = cacheService.getIfPresent(COURSE_CACHE, uid, courseId)

  /**
   * Retrieves the cached [CourseDataset] for [courseId] under [uid] or loads it via [loader].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param courseId Moodle course identifier.
   * @param loader supplier invoked when the course dataset is not cached.
   * @return cached or freshly loaded [CourseDataset].
   */
  fun getOrLoadCourse(
    uid: String,
    courseId: Int,
    loader: () -> CourseDataset,
  ): CourseDataset = cacheService.getOrLoad(COURSE_CACHE, uid, courseId, loader)

  /**
   * Evicts all cached datasets belonging to [courseId] within the user partition [uid].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param courseId Moodle course identifier.
   */
  fun evictCourse(
    uid: String,
    courseId: Int,
  ) {
    cacheService.evictScope(uid, courseId)
  }
}
