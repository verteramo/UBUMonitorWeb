/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client

import es.ubu.lsi.ubumonitorweb.core.client.Client
import es.ubu.lsi.ubumonitorweb.core.resolver.PhpMap
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleCategory
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleSection
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for interacting with Moodle course services.
 */
@Client("webservice-client")
interface CoreCourseClient {
  /**
   * Retrieves the course categories matching the specified criteria.
   *
   * @param criteria key-value pairs for filtering categories (empty to retrieve all)
   * @return list of course categories
   */
  @Client
  fun getCategories(
    @PhpMap criteria: List<Pair<String, Any>> = emptyList(),
  ): List<MoodleCategory>

  /**
   * Retrieves the contents (sections and modules) for the specified course ID.
   *
   * @param courseid course identifier in Moodle
   * @return list of course sections
   */
  @Client
  fun getContents(
    @RequestParam courseid: Int,
  ): List<MoodleSection>
}
