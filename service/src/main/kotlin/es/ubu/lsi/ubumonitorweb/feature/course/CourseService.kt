/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.cache.CacheService
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.catchClientError
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.getOrDefault
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.logs.LogRecordService
import es.ubu.lsi.ubumonitorweb.core.system.MarkdownService
import es.ubu.lsi.ubumonitorweb.core.system.VirtualThreadExecutor
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.LogRecord
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toCourse
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toParticipant
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toSection
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCourseClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreEnrolClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Service for fetching, normalizing, caching, and evicting Moodle courses and aggregated course datasets.
 *
 * Orchestrates concurrent Moodle calls via [VirtualThreadExecutor] and delegates partitioned
 * caching and eviction to [CacheService].
 *
 * @property coreEnrolClient HTTP client for enrollment and participant endpoints.
 * @property coreCourseClient HTTP client for core course and category endpoints.
 * @property logRecordService service providing parsed course activity log records.
 * @property markdownService service for rendering Markdown course summaries to HTML.
 * @property resourceResolver component for rewriting Moodle asset URLs into internal proxied endpoints.
 * @property cacheService service managing partitioned cache lookups and eviction.
 * @property virtualThreadExecutor executor running concurrent tasks on virtual threads with context propagation.
 *
 * @see CourseController
 * @see CourseMappingExtensions
 */
@Service
@Loggable
@ImportHttpServices(
  CoreEnrolClient::class,
  CoreCourseClient::class,
)
class CourseService(
  private val coreEnrolClient: CoreEnrolClient,
  private val coreCourseClient: CoreCourseClient,
  private val logRecordService: LogRecordService,
  private val markdownService: MarkdownService,
  private val resourceResolver: ResourceResolver,
  private val cacheService: CacheService,
  private val virtualThreadExecutor: VirtualThreadExecutor,
) {
  /**
   * Fetches and indexes Moodle course categories referenced by [courses].
   *
   * @param courses list of raw Moodle course DTOs.
   * @return map of category identifiers to [MoodleCategory] instances.
   */
  private fun getCategories(courses: List<MoodleCourse>): Map<Int, MoodleCategory> =
    courses
      .mapNotNull { it.category }
      .distinct()
      .takeIf { it.isNotEmpty() }
      ?.joinToString(",")
      ?.let { ids -> coreCourseClient.getCategories(listOf("ids" to ids)).associateBy { it.id } } ?: emptyMap()

  /**
   * Retrieves and normalizes the participants enrolled in [courseId].
   *
   * @param courseId Moodle course identifier.
   * @return list of normalized [Participant] instances with empty badge collections.
   */
  private fun getParticipants(courseId: Int): List<Participant> =
    coreEnrolClient.getEnrolledUsers(courseId).map { it.toParticipant(emptyList(), resourceResolver) }

  /**
   * Retrieves and normalizes the structural sections and modules of [courseId].
   *
   * @param courseId Moodle course identifier.
   * @return list of normalized [Section] instances.
   */
  private fun getSections(courseId: Int): List<Section> = coreCourseClient.getContents(courseId).map { it.toSection() }

  /**
   * Retrieves activity log records for [courseId], performing an incremental day-by-day fetch starting
   * from the latest cached record timestamp when [cachedLogs] is non-empty, or a full fetch otherwise.
   *
   * @param courseId Moodle course identifier.
   * @param timezone target time zone used to resolve day boundaries and localize timestamps.
   * @param cachedLogs previously cached log records ordered by descending [LogRecord.timestamp].
   * @return merged list of [LogRecord] items ordered by descending timestamp.
   */
  private fun resolveLogRecords(
    courseId: Int,
    timezone: ZoneId,
    cachedLogs: List<LogRecord>,
  ): List<LogRecord> {
    val lastTimestamp =
      cachedLogs.firstOrNull()?.timestamp ?: return catchClientError {
        logRecordService.getLogRecords(
          courseId,
          timezone,
        )
      }.getOrDefault(emptyList())

    val startDate = Instant.ofEpochSecond(lastTimestamp).atZone(timezone).toLocalDate()
    val today = LocalDate.now(timezone)
    val incrementalLogs =
      generateSequence(startDate) { date -> date.plusDays(1).takeIf { !it.isAfter(today) } }
        .toList()
        .asReversed()
        .flatMap { date ->
          val sinceTs =
            if (date == startDate) {
              lastTimestamp + 1
            } else {
              date.atStartOfDay(timezone).toEpochSecond()
            }
          catchClientError {
            logRecordService.getLogRecords(courseId, timezone, sinceTs)
          }.getOrDefault(emptyList())
        }

    return incrementalLogs + cachedLogs
  }

  /**
   * Retrieves all courses in which [userId] is enrolled, enriched with their category names
   * and normalized URLs resolved against [siteUrl].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param userId Moodle user identifier.
   * @param siteUrl base URL of the Moodle site.
   * @return cached or freshly fetched list of enrolled [Course] items.
   */
  fun getCourses(
    uid: String,
    userId: Int,
    siteUrl: String,
  ): List<Course> =
    cacheService.getOrLoad("courses", uid) {
      coreEnrolClient.getUsersCourses(userId).let { courses ->
        val categories = getCategories(courses)
        courses.map { course ->
          course.toCourse(
            siteUrl,
            course.category?.let { categories[it] }?.name,
            markdownService,
            resourceResolver,
          )
        }
      }
    }

  /**
   * Evicts all cached courses and course datasets belonging to the user partition [uid].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   */
  fun evictCourses(uid: String) {
    cacheService.evictPartition(uid)
  }

  /**
   * Retrieves the aggregated dataset (participants, sections, and activity log records) for [courseId].
   *
   * Any sub-resource returning a `4xx` client error defaults to an empty list and remains cached
   * as part of the returned [CourseDataset] until explicitly evicted or expired.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param courseId Moodle course identifier.
   * @param timezone target time zone used to localize activity log timestamps.
   * @return cached or freshly synchronized [CourseDataset] snapshot.
   */
  fun getCourse(
    uid: String,
    courseId: Int,
    timezone: ZoneId,
  ): CourseDataset {
    val cachedLogs = cacheService.getIfPresent<CourseDataset>("course", uid, courseId)?.logRecords.orEmpty()

    return cacheService.getOrLoad("course", uid, courseId) {
      virtualThreadExecutor.run {
        val participants =
          submit {
            catchClientError { getParticipants(courseId) }.getOrDefault(emptyList())
          }
        val sections =
          submit {
            catchClientError { getSections(courseId) }.getOrDefault(emptyList())
          }
        val logRecords =
          submit {
            resolveLogRecords(courseId, timezone, cachedLogs)
          }

        CourseDataset(
          participants = participants.get(),
          sections = sections.get(),
          logRecords = logRecords.get(),
          fetchedAt = System.currentTimeMillis(),
        )
      }
    }
  }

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
