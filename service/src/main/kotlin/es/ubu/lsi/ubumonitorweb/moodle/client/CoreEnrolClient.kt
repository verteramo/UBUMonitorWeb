/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.resolver.PhpMap
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCourse
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleUser
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for querying Moodle user enrollments and course participants.
 */
@ClientProfile("webservice-client")
interface CoreEnrolClient {
  /**
   * Retrieves the courses in which the specified user is enrolled.
   *
   * @param userid Moodle user identifier.
   * @param returnusercount whether to include enrolled user counts (`1` to include, `0` to omit).
   * @return list of enrolled courses.
   */
  @ClientProfile
  fun getUsersCourses(
    @RequestParam userid: Int,
    @RequestParam returnusercount: Int = 0,
  ): List<MoodleCourse>

  /**
   * Retrieves the users enrolled in the specified course.
   *
   * @param courseid Moodle course identifier.
   * @param options optional key-value pairs for filtering results.
   * @return list of enrolled users.
   */
  @ClientProfile
  fun getEnrolledUsers(
    @RequestParam courseid: Int,
    @PhpMap(keyName = "name") options: List<Pair<String, Any>> = emptyList(),
  ): List<MoodleUser>
}
