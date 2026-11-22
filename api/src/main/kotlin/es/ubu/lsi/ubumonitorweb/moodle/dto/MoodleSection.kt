/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

import es.ubu.lsi.ubumonitorweb.domain.Section

/**
 * Moodle web service DTO representing course section returned by `core_course_get_contents`.
 */
data class MoodleSection(
  val id: Int,
  val name: String?,
  val visible: Int,
  val summary: String,
  val summaryformat: Int,
  val section: Int?,
  val hiddenbynumsections: Int?,
  val uservisible: Boolean?,
  val availabilityinfo: String?,
  val component: String?,
  val itemid: Int?,
  val modules: List<MoodleModule>,
) {
  /**
   * Maps Moodle section DTO into normalized domain {@link Section}, propagating section `id`
   * to each child module.
   *
   * @return normalized [Section] domain instance.
   */
  fun toSection(): Section =
    Section(
      id = id,
      name = name,
      order = section,
      isVisible = visible == 1,
      isUserVisible = uservisible == true,
      modules = modules.map { it.toModule(id) },
    )
}
