/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.core.resolver.PhpMap
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSection
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for querying Moodle course categories and contents.
 */
@ClientProfile("webservice-client")
interface CoreCourseClient {
  /**
   * Retrieves course categories matching the specified filter criteria.
   *
   * @param criteria key-value filter pairs (empty to retrieve all).
   * @return list of matching course categories.
   */
  @ClientProfile
  fun getCategories(
    @PhpMap criteria: List<Pair<String, Any>> = emptyList(),
  ): List<MoodleCategory>

  /**
   * Retrieves the sections and modules for the specified course.
   *
   * @param courseid Moodle course identifier.
   * @return list of course sections.
   */
  @ClientProfile
  fun getContents(
    @RequestParam courseid: Int,
  ): List<MoodleSection>
}
