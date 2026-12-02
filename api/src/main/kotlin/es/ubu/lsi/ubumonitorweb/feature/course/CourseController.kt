/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.cache.DatasetCacheService
import es.ubu.lsi.ubumonitorweb.core.cache.getOrThrow
import es.ubu.lsi.ubumonitorweb.core.logs.LogService
import es.ubu.lsi.ubumonitorweb.domain.Completion
import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.Event
import es.ubu.lsi.ubumonitorweb.domain.Grade
import es.ubu.lsi.ubumonitorweb.domain.LogEntry
import es.ubu.lsi.ubumonitorweb.domain.Participant
import es.ubu.lsi.ubumonitorweb.domain.Section
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for retrieving course data, related course resources, and cache invalidation triggers.
 *
 * @param courseService service for fetching and normalizing course data.
 * @param logService service for retrieving and parsing course activity logs.
 * @param datasetCacheService service for evicting cached user and course datasets.
 *
 * @see CourseService
 * @see LogService
 * @see DatasetCacheService
 */
@RestController
@RequestMapping("/api/courses")
class CourseController(
  private val courseService: CourseService,
  private val logService: LogService,
  private val datasetCacheService: DatasetCacheService,
) {
  /**
   * Retrieves all courses in which the authenticated user is enrolled.
   *
   * @param user authenticated user principal.
   * @return list of normalized [Course] instances.
   */
  @GetMapping
  fun getCourses(
    @AuthenticationPrincipal user: User,
  ): List<Course> = courseService.getUserCourses(user)

  /**
   * Evicts all cached datasets and courses for the authenticated user so subsequent
   * requests fetch fresh data from Moodle.
   *
   * @param user authenticated user principal.
   */
  @PostMapping("/refresh")
  fun refreshUserCourses(
    @AuthenticationPrincipal user: User,
  ) {
    datasetCacheService.evictUser(user)
  }

  /**
   * Evicts all cached datasets for the specified course so subsequent requests
   * fetch fresh data from Moodle.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   */
  @PostMapping("/{id}/refresh")
  fun refreshCourse(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ) {
    datasetCacheService.evictCourse(user, id)
  }

  /**
   * Retrieves the participants enrolled in the specified course.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   * @return list of enrolled [Participant] instances.
   */
  @GetMapping("/{id}/participants")
  fun getParticipants(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<Participant> = courseService.getParticipants(user, id)

  /**
   * Retrieves the structural sections and modules of the specified course.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   * @return list of course [Section] instances.
   */
  @GetMapping("/{id}/sections")
  fun getSections(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<Section> = courseService.getSections(user, id)

  /**
   * Retrieves the gradebook reports for all users in the specified course.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   * @return list of user [Grade] reports.
   */
  @GetMapping("/{id}/grades")
  fun getGrades(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<Grade> = courseService.getGrades(user, id)

  /**
   * Retrieves the calendar events associated with the specified course.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   * @return list of course [Event] instances.
   */
  @GetMapping("/{id}/events")
  fun getEvents(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<Event> = courseService.getEvents(user, id)

  /**
   * Retrieves and parses the activity logs of the specified course in the authenticated user's timezone.
   *
   * @param user authenticated user principal.
   * @param id course identifier.
   * @return list of parsed [LogEntry] records.
   */
  @GetMapping("/{id}/logs")
  fun getCourseLogs(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<LogEntry> = logService.getLogs(id, user).getOrThrow()

  /**
   * Retrieves the activity completion statuses for a user within a course.
   *
   * @param user authenticated user principal.
   * @param courseId course identifier.
   * @param userId target user identifier.
   * @return list of activity [Completion] statuses.
   */
  @GetMapping("/{courseId}/completion/{userId}")
  fun getCompletion(
    @AuthenticationPrincipal user: User,
    @PathVariable courseId: Int,
    @PathVariable userId: Int,
  ): List<Completion> = courseService.getCompletion(user, courseId, userId)
}
