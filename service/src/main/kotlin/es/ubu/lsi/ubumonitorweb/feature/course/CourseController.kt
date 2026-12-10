/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller exposing Moodle course listings, aggregated course datasets,
 * and cache eviction actions.
 *
 * @property courseService service providing course listings, aggregated course datasets, and cache eviction.
 *
 * @see CourseService
 */
@RestController
@RequestMapping("/courses")
class CourseController(
  private val courseService: CourseService,
) {
  /**
   * Retrieves all Moodle courses in which the authenticated user is enrolled.
   *
   * @param user authenticated domain user injected by Spring Security.
   * @return list of enrolled [Course] items.
   */
  @GetMapping
  fun getCourses(
    @AuthenticationPrincipal user: User,
  ): List<Course> = courseService.getCourses(user.uid, user.id, user.siteUrl)

  /**
   * Evicts all cached courses and course datasets for the authenticated user.
   *
   * @param user authenticated domain user injected by Spring Security.
   */
  @DeleteMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun evictCourses(
    @AuthenticationPrincipal user: User,
  ) {
    courseService.evictCourses(user.uid)
  }

  /**
   * Retrieves the aggregated dataset (participants, sections, and activity log records) for [id].
   *
   * @param id Moodle course identifier.
   * @param user authenticated domain user injected by Spring Security.
   * @return aggregated [CourseDataset] snapshot.
   */
  @GetMapping("/{id}")
  fun getCourse(
    @PathVariable id: Int,
    @AuthenticationPrincipal user: User,
  ): CourseDataset = courseService.getCourse(user.uid, id, user.timezone)

  /**
   * Evicts all cached datasets belonging to [id] for the authenticated user.
   *
   * @param user authenticated domain user injected by Spring Security.
   * @param id Moodle course identifier.
   */
  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun evictCourse(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ) {
    courseService.evictCourse(user.uid, id)
  }
}
