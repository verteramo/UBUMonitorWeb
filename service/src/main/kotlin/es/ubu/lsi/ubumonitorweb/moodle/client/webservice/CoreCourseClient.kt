/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.client.resolver.PhpMap
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSection
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for querying Moodle course categories, contents, and favourite states.
 */
@ClientProfile("private-rest-client")
interface CoreCourseClient {
  /**
   * Retrieves course categories matching the specified filter criteria.
   *
   * @param criteria key-value filter pairs (empty to retrieve all).
   * @return collection of matching course categories.
   */
  @PostExchange
  fun getCategories(
    @PhpMap criteria: Collection<Pair<String, Any>> = emptyList(),
  ): Collection<MoodleCategory>

  /**
   * Retrieves the sections and modules for the specified course.
   *
   * @param courseid Moodle course identifier.
   * @return collection of course sections.
   */
  @PostExchange
  fun getContents(
    @RequestParam courseid: Int,
  ): Collection<MoodleSection>

  /**
   * Updates the favourite status for the specified courses.
   *
   * @param courses map of Moodle course identifiers to favourite flags (`1` for favourite, `0` otherwise).
   * @return raw Moodle web service response payload.
   */
  @PostExchange
  fun setFavouriteCourses(
    @PhpMap(keyName = "id", valueName = "favourite") courses: Map<Int, Int>,
  ): Any
}
