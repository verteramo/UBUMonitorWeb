/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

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
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for retrieving course data and related course resources.
 *
 * @param courseService service for fetching and normalizing course data.
 * @param logService service for retrieving and parsing course activity logs.
 *
 * @see CourseService
 * @see LogService
 */
@RestController
@RequestMapping("/api/courses")
class CourseController(
  private val courseService: CourseService,
  private val logService: LogService,
) {
  /**
   * Retrieves all courses in which the authenticated user is enrolled.
   *
   * @param user authenticated user principal providing the Moodle user ID and site base URL.
   * @return list of normalized [Course] instances.
   */
  @GetMapping
  fun getCourses(
    @AuthenticationPrincipal user: User,
  ): List<Course> = courseService.getUserCourses(user.id, user.siteUrl)

  /**
   * Retrieves the participants enrolled in the specified course.
   *
   * @param id course identifier.
   * @return list of enrolled [Participant] instances.
   */
  @GetMapping("/{id}/participants")
  fun getParticipants(
    @PathVariable id: Int,
  ): List<Participant> = courseService.getParticipants(id)

  /**
   * Retrieves the structural sections and modules of the specified course.
   *
   * @param id course identifier.
   * @return list of course [Section] instances.
   */
  @GetMapping("/{id}/sections")
  fun getSections(
    @PathVariable id: Int,
  ): List<Section> = courseService.getSections(id)

  /**
   * Retrieves the gradebook reports for all users in the specified course.
   *
   * @param id course identifier.
   * @return list of user [Grade] reports.
   */
  @GetMapping("/{id}/grades")
  fun getGrades(
    @PathVariable id: Int,
  ): List<Grade> = courseService.getGrades(id)

  /**
   * Retrieves the calendar events associated with the specified course.
   *
   * @param id course identifier.
   * @return list of course [Event] instances.
   */
  @GetMapping("/{id}/events")
  fun getEvents(
    @PathVariable id: Int,
  ): List<Event> = courseService.getEvents(id)

  /**
   * Retrieves and parses the activity logs of the specified course in the authenticated user's timezone.
   *
   * @param user authenticated user principal providing the target timezone.
   * @param id course identifier.
   * @return list of parsed [LogEntry] records.
   */
  @GetMapping("/{id}/logs")
  fun getLogs(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ): List<LogEntry> = logService.getLogs(id, user.timezone)

  /**
   * Retrieves the activity completion statuses for a user within a course.
   *
   * @param courseId course identifier.
   * @param userId user identifier.
   * @return list of activity [Completion] statuses.
   */
  @GetMapping("{courseId}/completion/{userId}")
  fun getCompletion(
    @PathVariable courseId: Int,
    @PathVariable userId: Int,
  ): List<Completion> = courseService.getCompletion(courseId, userId)
}
