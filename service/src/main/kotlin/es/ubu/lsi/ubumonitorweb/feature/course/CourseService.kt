/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.catchClientError
import es.ubu.lsi.ubumonitorweb.core.cache.CachedOutcome.Companion.getOrDefault
import es.ubu.lsi.ubumonitorweb.core.concurrency.VirtualThreadExecutor
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.text.MarkdownService
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.CourseDataset
import es.ubu.lsi.ubumonitorweb.domain.LogEntry
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toCourse
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toParticipant
import es.ubu.lsi.ubumonitorweb.feature.course.CourseMappingExtensions.toSection
import es.ubu.lsi.ubumonitorweb.feature.report.ReportService
import es.ubu.lsi.ubumonitorweb.feature.resource.ResourceResolver
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreCourseClient
import es.ubu.lsi.ubumonitorweb.moodle.client.webservice.CoreEnrolClient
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
 * Orchestrates concurrent Moodle calls via [VirtualThreadExecutor], delegates partitioned
 * caching and eviction to [CourseCache], and enriches course listings with snapshot metadata
 * from [SnapshotService].
 *
 * @property coreEnrolClient HTTP client for enrollment and participant endpoints.
 * @property coreCourseClient HTTP client for core course and category endpoints.
 * @property reportService service providing parsed course activity log entries.
 * @property markdownService service for rendering Markdown course summaries to HTML.
 * @property resourceResolver component for rewriting Moodle asset URLs into internal proxied endpoints.
 * @property courseCache component managing partitioned cache lookups and eviction.
 * @property snapshotService service providing persisted snapshot metadata per course.
 * @property virtualThreadExecutor executor running concurrent tasks on virtual threads with context propagation.
 *
 * @see CourseController
 * @see CourseMappingExtensions
 * @see CourseCache
 * @see SnapshotService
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
  private val reportService: ReportService,
  private val markdownService: MarkdownService,
  private val resourceResolver: ResourceResolver,
  private val courseCache: CourseCache,
  private val snapshotService: SnapshotService,
  private val virtualThreadExecutor: VirtualThreadExecutor,
) {
  /**
   * Fetches and indexes Moodle course categories referenced by [courses].
   *
   * @param courses list of raw Moodle course DTOs.
   * @return map of category identifiers to [MoodleCategory] instances.
   */
  private fun getCategories(courses: Collection<MoodleCourse>): Map<Int, MoodleCategory> =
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
   * Retrieves activity log entries for [courseId], performing an incremental day-by-day fetch starting
   * from the latest cached entry timestamp when [cachedLogs] is non-empty, or a full fetch otherwise.
   *
   * @param courseId Moodle course identifier.
   * @param timezone target time zone used to resolve day boundaries and localize timestamps.
   * @param cachedLogs previously cached log entries ordered by descending [LogEntry.timestamp].
   * @return merged list of [LogEntry] items ordered by descending timestamp.
   */
  private fun resolveLogEntries(
    courseId: Int,
    timezone: ZoneId,
    cachedLogs: List<LogEntry>,
  ): List<LogEntry> {
    val lastTimestamp =
      cachedLogs.firstOrNull()?.timestamp ?: return catchClientError {
        reportService.getLogEntries(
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
            reportService.getLogEntries(courseId, timezone, sinceTs)
          }.getOrDefault(emptyList())
        }

    return incrementalLogs + cachedLogs
  }

  /**
   * Retrieves all courses in which [userId] is enrolled, enriched with their category names,
   * normalized URLs resolved against [siteUrl], and persisted snapshot metadata loaded dynamically
   * from [SnapshotService] without invalidating the course cache.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param userId Moodle user identifier.
   * @param siteUrl base URL of the Moodle site.
   * @return cached or freshly fetched list of enrolled [Course] items with their snapshots.
   */
  fun getCourses(
    uid: String,
    userId: Int,
    siteUrl: String,
  ): List<Course> {
    val courses =
      courseCache.getOrLoadCourses(uid) {
        coreEnrolClient.getUsersCourses(userId).let { moodleCourses ->
          val categories = getCategories(moodleCourses)
          moodleCourses.map { course ->
            course.toCourse(
              siteUrl,
              course.category?.let { categories[it] }?.name,
              markdownService,
              resourceResolver,
            )
          }
        }
      }

    val snapshotsByCourse = snapshotService.getSnapshotsByCourse(uid, siteUrl)

    return courses.map { course ->
      course.copy(snapshots = snapshotsByCourse[course.id].orEmpty())
    }
  }

  /**
   * Evicts all cached courses and course datasets belonging to the user partition [uid].
   *
   * @param uid unique cache partition identifier for the authenticated user.
   */
  fun evictCourses(uid: String) {
    courseCache.evictAll(uid)
  }

  /**
   * Retrieves the aggregated dataset (participants, sections, and activity log entries) for [courseId].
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
    val cachedLogs = courseCache.getCourseIfPresent(uid, courseId)?.logEntries.orEmpty()

    return courseCache.getOrLoadCourse(uid, courseId) {
      virtualThreadExecutor.run {
        val participants =
          submit {
            catchClientError { getParticipants(courseId) }.getOrDefault(emptyList())
          }
        val sections =
          submit {
            catchClientError { getSections(courseId) }.getOrDefault(emptyList())
          }
        val logEntries =
          submit {
            resolveLogEntries(courseId, timezone, cachedLogs)
          }

        CourseDataset(
          participants = participants.get(),
          sections = sections.get(),
          logEntries = logEntries.get(),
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
    courseCache.evictCourse(uid, courseId)
  }

  /**
   * Updates the favourite status of [courseId] in Moodle and evicts the cached course list
   * for [uid] so subsequent reads reflect the updated state.
   *
   * @param uid unique cache partition identifier for the authenticated user.
   * @param courseId Moodle course identifier.
   * @param favourite target favourite state (`true` to star, `false` to unstar).
   */
  fun setFavourite(
    uid: String,
    courseId: Int,
    favourite: Boolean,
  ) {
    coreCourseClient.setFavouriteCourses(mapOf(courseId to if (favourite) 1 else 0))
    courseCache.evictCourses(uid)
  }
}
