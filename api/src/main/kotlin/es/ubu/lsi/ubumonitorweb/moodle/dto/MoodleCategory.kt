/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Data transfer object representing a course category returned by the
 * [core_course_get_categories](https://docs.moodle.org/dev/Web_service_API_functions#:~:text=core_course_get_categories)
 * web service function.
 *
 * @property id unique Moodle category identifier.
 * @property parent identifier of the parent category, or `0` if this is a top-level category.
 * @property name display name of the category.
 * @property description category description text.
 * @property descriptionformat format of [description] (`1` = HTML, `0` = MOODLE, `2` = PLAIN, `4` = MARKDOWN).
 * @property sortorder display ordering index among sibling categories.
 * @property coursecount number of courses directly assigned to this category.
 */
data class MoodleCategory(
  val id: Int,
  val parent: Int,
  val name: String,
  val description: String,
  val descriptionformat: Int,
  val sortorder: Int,
  val coursecount: Int,
)
