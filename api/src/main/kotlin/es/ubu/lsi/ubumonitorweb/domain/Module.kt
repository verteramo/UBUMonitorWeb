/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing an activity or resource module within a course section.
 *
 * @property id course module identifier (`cmid`).
 * @property url direct URL to the module resource, or `null` if not directly navigable.
 * @property name display title of the module.
 * @property type internal module type identifier (e.g., `assign`, `forum`, `resource`).
 * @property plural localized plural display name of the module type.
 * @property purpose pedagogical purpose category of the module (e.g., `assessment`, `collaboration`, `content`).
 * @property picture URL of the module icon.
 * @property completion completion tracking mode configured for the module.
 * @property isVisible whether the module is marked as visible in the course structure.
 * @property isUserVisible whether the module is accessible and visible to the current user.
 * @property sinceTs Unix timestamp from which the module becomes available, or `null` if unrestricted.
 * @property untilTs Unix timestamp until which the module remains available, or `null` if unrestricted.
 *
 * @see Section
 */
data class Module(
  val id: Int,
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
