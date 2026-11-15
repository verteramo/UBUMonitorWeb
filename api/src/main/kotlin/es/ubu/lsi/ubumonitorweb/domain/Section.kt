/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing a structural section within a Moodle course.
 *
 * @property id unique course section identifier.
 * @property name display title of the section, or `null` if unnamed.
 * @property order zero-based display position of the section within the course, or `null` if unspecified.
 * @property isVisible whether the section is marked as visible in the course structure.
 * @property isUserVisible whether the section is visible to the current user.
 * @property modules ordered list of activity modules contained within the section.
 *
 * @see Module
 */
data class Section(
  val id: Int,
  val name: String?,
  val order: Int?,
  val isVisible: Boolean,
  val isUserVisible: Boolean,
  val modules: List<Module>,
)
