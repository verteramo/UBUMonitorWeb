/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.cache.CacheRegion
import es.ubu.lsi.ubumonitorweb.core.system.MarkdownService
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.preformatted
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.resolveRelativeUrls
import es.ubu.lsi.ubumonitorweb.domain.Completion
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.Event
import es.ubu.lsi.ubumonitorweb.domain.Grade
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCalendarClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCompletionClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCourseClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreEnrolClient
import es.ubu.lsi.ubumonitorweb.moodle.client.GradereportUserClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import org.springframework.cache.annotation.Cacheable
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for fetching, normalizing, and caching Moodle course data and related resources.
 *
 * All cached entries are isolated per authenticated user via [User.uid] to prevent cross-user
 * data leakage across concurrent sessions.
 *
 * @param coreEnrolClient HTTP client for enrollment and participant endpoints.
 * @param coreCourseClient HTTP client for core course and category endpoints.
 * @param coreCompletionClient HTTP client for activity completion endpoints.
 * @param coreCalendarClient HTTP client for calendar event endpoints.
 * @param gradereportUserClient HTTP client for user gradebook report endpoints.
 * @param markdownService service for rendering Markdown course summaries to HTML.
 *
 * @see CourseController
 * @see CacheRegion
 */
@Service
@ImportHttpServices(
  CoreEnrolClient::class,
  CoreCourseClient::class,
  CoreCompletionClient::class,
  CoreCalendarClient::class,
  GradereportUserClient::class,
)
class CourseService(
  private val coreEnrolClient: CoreEnrolClient,
  private val coreCourseClient: CoreCourseClient,
  private val coreCompletionClient: CoreCompletionClient,
  private val coreCalendarClient: CoreCalendarClient,
  private val gradereportUserClient: GradereportUserClient,
  private val markdownService: MarkdownService,
) {
  /**
   * Normalizes the course summary into HTML according to Moodle's `summaryformat`
   * (`0` = MOODLE, `1` = HTML, `2` = PLAIN, `4` = MARKDOWN) and resolves relative URLs
   * against [siteUrl] when applicable.
   *
   * @param siteUrl base URL of the Moodle site used to resolve relative links and media.
   * @return normalized HTML summary string, or `null` if the summary is blank.
   */
  private fun MoodleCourse.resolveSummary(siteUrl: String): String? =
    takeIf { summary.isNotBlank() }?.let {
      when (summaryformat) {
        0, 2 -> summary.preformatted
        1 -> summary.resolveRelativeUrls(siteUrl)
        4 -> markdownService.toHtml(summary).resolveRelativeUrls(siteUrl)
        else -> summary
      }
    }

  /**
   * Maps this [MoodleCourse] DTO into a domain [Course], enriching it with the
   * resolved [categoryName] and normalizing its summary against [siteUrl].
   *
   * @param siteUrl base URL of the Moodle site used to resolve relative URLs in the summary.
   * @param categoryName resolved category name for the course, or `null` if unavailable.
   * @return mapped [Course] domain instance.
   */
  private fun MoodleCourse.toDomain(
    siteUrl: String,
    categoryName: String?,
  ): Course =
    Course(
      id = id,
      name = fullname,
      lang = lang?.takeIf { it.isNotBlank() },
      picture = courseimage,
      category = categoryName,
      summary = resolveSummary(siteUrl),
      enrolledUserCount = enrolledusercount,
      progress = progress,
      isCompleted = completed ?: false,
      isVisible = visible ?: true,
      isHidden = hidden ?: false,
      isFavourite = isfavourite ?: false,
      startDateTs = startdate?.takeIf { it > 0 },
      endDateTs = enddate?.takeIf { it > 0 },
      lastAccessTs = lastaccess?.takeIf { it > 0 },
      url = "$siteUrl/course/view.php?id=$id",
    )

  /**
   * Fetches and indexes Moodle course categories referenced by [courses].
   *
   * @param courses list of raw Moodle course DTOs.
   * @return map of category identifiers to [MoodleCategory] instances.
   */
  private fun getCategories(courses: List<MoodleCourse>): Map<Int, MoodleCategory> =
    courses.mapNotNull { it.category }.distinct().takeIf { it.isNotEmpty() }?.joinToString(",")?.let { ids ->
      coreCourseClient.getCategories(listOf("ids" to ids)).associateBy { it.id }
    } ?: emptyMap()

  /**
   * Retrieves all courses in which [user] is enrolled, enriched with their category names.
   *
   * @param user authenticated domain user.
   * @return list of enrolled courses with resolved category names.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.USER_COURSES],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.UserScopeKey(#user.uid)",
  )
  fun getUserCourses(user: User): List<Course> =
    coreEnrolClient.getUsersCourses(user.id).let { courses ->
      getCategories(courses).let { categories ->
        courses.map { course ->
          course.toDomain(user.siteUrl, course.category?.let { categories[it] }?.name)
        }
      }
    }

  /**
   * Retrieves the participants enrolled in the specified course.
   *
   * @param user authenticated domain user.
   * @param id Moodle course identifier.
   * @return list of normalized [Participant] instances.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_PARTICIPANTS],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CourseScopeKey(#user.uid, #id)",
  )
  fun getParticipants(
    user: User,
    id: Int,
  ): List<Participant> = coreEnrolClient.getEnrolledUsers(id).map { it.toParticipant() }

  /**
   * Retrieves the sections and modules of the specified course.
   *
   * @param user authenticated domain user.
   * @param id Moodle course identifier.
   * @return list of normalized [Section] instances.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_SECTIONS],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CourseScopeKey(#user.uid, #id)",
  )
  fun getSections(
    user: User,
    id: Int,
  ): List<Section> = coreCourseClient.getContents(id).map { it.toSection() }

  /**
   * Retrieves the gradebook reports for all users in the specified course.
   *
   * @param user authenticated domain user.
   * @param id Moodle course identifier.
   * @return list of normalized [Grade] instances.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_GRADES],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CourseScopeKey(#user.uid, #id)",
  )
  fun getGrades(
    user: User,
    id: Int,
  ): List<Grade> = gradereportUserClient.getGradeItems(id).usergrades.map { it.toGrade() }

  /**
   * Retrieves the calendar events associated with the specified course.
   *
   * @param user authenticated domain user.
   * @param id Moodle course identifier.
   * @return list of normalized [Event] instances.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_EVENTS],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CourseScopeKey(#user.uid, #id)",
  )
  fun getEvents(
    user: User,
    id: Int,
  ): List<Event> = coreCalendarClient.getCalendarEvents(mapOf("courseids" to listOf(id))).events.map { it.toEvent() }

  /**
   * Retrieves the activity completion statuses for a user within a course.
   *
   * @param user authenticated domain user.
   * @param courseId Moodle course identifier.
   * @param userId target Moodle user identifier.
   * @return list of normalized [Completion] instances.
   */
  @Cacheable(
    cacheNames = [CacheRegion.Names.COURSE_COMPLETION],
    key = "new es.ubu.lsi.ubumonitorweb.core.cache.CompletionScopeKey(#user.uid, #courseId, #userId)",
  )
  fun getCompletion(
    user: User,
    courseId: Int,
    userId: Int,
  ): List<Completion> =
    coreCompletionClient.getActivitiesCompletionStatus(courseId, userId).statuses.map {
      it.toCompletion()
    }
}
