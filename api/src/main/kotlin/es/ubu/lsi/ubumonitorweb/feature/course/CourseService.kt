/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.domain.Completion
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.Event
import es.ubu.lsi.ubumonitorweb.domain.Grade
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCalendarClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCompletionClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreCourseClient
import es.ubu.lsi.ubumonitorweb.moodle.client.CoreEnrolClient
import es.ubu.lsi.ubumonitorweb.moodle.client.GradereportUserClient
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import org.springframework.stereotype.Service
import org.springframework.web.service.registry.ImportHttpServices

/**
 * Service for fetching and normalizing Moodle course data and related resources.
 *
 * Maintains an in-memory cache of resolved Moodle categories indexed by ID and name to enrich course
 * records without redundant web service requests.
 *
 * @param coreEnrolClient HTTP client for enrollment and participant endpoints.
 * @param coreCourseClient HTTP client for core course and category endpoints.
 * @param coreCompletionClient HTTP client for activity completion endpoints.
 * @param coreCalendarClient HTTP client for calendar event endpoints.
 * @param gradereportUserClient HTTP client for user gradebook report endpoints.
 *
 * @see CourseController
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
) {
  private fun MoodleCourse.toDomain(categoryName: String?): Course =
    Course(
      id = id,
      name = fullname,
      lang = lang?.takeIf { it.isNotBlank() },
      picture = courseimage,
      category = categoryName,
      summary = summary,
      summaryFormat = summaryformat,
      enrolledUserCount = enrolledusercount,
      progress = progress,
      isCompleted = completed ?: false,
      isVisible = visible ?: true,
      isHidden = hidden ?: false,
      isFavourite = isfavourite ?: false,
      startDateTs = startdate?.takeIf { it > 0 },
      endDateTs = enddate?.takeIf { it > 0 },
      lastAccessTs = lastaccess?.takeIf { it > 0 },
    )

  private fun getCategories(courses: List<MoodleCourse>): Map<Int, MoodleCategory> =
    courses.mapNotNull { it.category }.distinct().takeIf { it.isNotEmpty() }?.joinToString(",")?.let { ids ->
      coreCourseClient.getCategories(listOf("ids" to ids)).associateBy { it.id }
    } ?: emptyMap()

  /**
   * Retrieves all courses in which the specified user is enrolled, enriched with their category names.
   *
   * @param userId user identifier in Moodle
   * @return list of enrolled courses with resolved category names
   */
  fun getUserCourses(userId: Int): List<Course> =
    coreEnrolClient.getUsersCourses(userId).let { courses ->
      getCategories(courses).let { categories ->
        courses.map { course ->
          course.toDomain(course.category?.let { categories[it] }?.name)
        }
      }
    }

  /**
   * Retrieves the participants enrolled in the specified course.
   *
   * @param id Moodle course identifier.
   * @return list of normalized [Participant] instances.
   */
  fun getParticipants(id: Int): List<Participant> = coreEnrolClient.getEnrolledUsers(id).map { it.toParticipant() }

  /**
   * Retrieves the sections and modules of the specified course.
   *
   * @param id Moodle course identifier.
   * @return list of normalized [Section] instances.
   */
  fun getSections(id: Int): List<Section> = coreCourseClient.getContents(id).map { it.toSection() }

  /**
   * Retrieves the gradebook reports for all users in the specified course.
   *
   * @param id Moodle course identifier.
   * @return list of normalized [Grade] instances.
   */
  fun getGrades(id: Int): List<Grade> = gradereportUserClient.getGradeItems(id).usergrades.map { it.toGrade() }

  /**
   * Retrieves the calendar events associated with the specified course.
   *
   * @param id Moodle course identifier.
   * @return list of normalized [Event] instances.
   */
  fun getEvents(id: Int): List<Event> =
    coreCalendarClient.getCalendarEvents(mapOf("courseids" to listOf(id))).events.map { it.toEvent() }

  /**
   * Retrieves the activity completion statuses for a user within a course.
   *
   * @param courseId Moodle course identifier.
   * @param userId Moodle user identifier.
   * @return list of normalized [Completion] instances.
   */
  fun getCompletion(
    courseId: Int,
    userId: Int,
  ): List<Completion> =
    coreCompletionClient.getActivitiesCompletionStatus(courseId, userId).statuses.map {
      it.toCompletion()
    }
}
