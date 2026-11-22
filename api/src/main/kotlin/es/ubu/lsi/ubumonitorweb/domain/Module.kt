/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model representing activity or resource module within course section.
 *
 * @property id course module identifier (`cmid`).
 * @property sectionId parent course section identifier.
 * @property url direct URL to module resource, or `null` if not directly navigable.
 * @property name display title of module.
 * @property type internal module type identifier (e.g., `assign`, `forum`, `resource`).
 * @property plural localized plural display name of module type.
 * @property purpose pedagogical purpose category of module (e.g., `assessment`, `collaboration`, `content`).
 * @property picture URL of module icon.
 * @property completion completion tracking mode configured for module.
 * @property isVisible whether module is marked as visible in course structure.
 * @property isUserVisible whether module is accessible and visible to current user.
 * @property sinceTs Unix timestamp from which module becomes available, or `null` if unrestricted.
 * @property untilTs Unix timestamp until which module remains available, or `null` if unrestricted.
 *
 * @see Section
 */
data class Module(
  val id: Int,
  val sectionId: Int,
  val url: String?,
  val name: String,
  val type: String,
  val plural: String,
  val purpose: String,
  val picture: String,
  val completion: Int,
  val isVisible: Boolean,
  val isUserVisible: Boolean,
  val sinceTs: Long?,
  val untilTs: Long?,
)
