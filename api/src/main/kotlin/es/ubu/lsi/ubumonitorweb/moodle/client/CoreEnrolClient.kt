/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.Client
import es.ubu.lsi.ubumonitorweb.core.resolver.PhpMap
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for interacting with Moodle enrollment services.
 */
@Client("webservice-client")
interface CoreEnrolClient {
  /**
   * Retrieves the courses in which the specified user is enrolled.
   *
   * @param userid user identifier in Moodle
   * @param returnusercount flag for including the enrolled user count (`1` by default, `0` to omit it)
   * @return list of courses in which the user is enrolled
   */
  @Client
  fun getUsersCourses(
    @RequestParam userid: Int,
    @RequestParam returnusercount: Int = 0,
  ): List<MoodleCourse>

  /**
   * Retrieves the enrolled users for the specified course ID.
   *
   * @param courseid course identifier in Moodle
   * @param options optional key-value pairs for filtering the returned users
   * @return list of users enrolled in the course
   */
  @Client
  fun getEnrolledUsers(
    @RequestParam courseid: Int,
    @PhpMap(keyName = "name") options: List<Pair<String, Any>> = emptyList(),
  ): List<MoodleUser>
}
