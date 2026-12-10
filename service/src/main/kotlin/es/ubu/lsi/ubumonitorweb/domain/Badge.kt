/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model representing an awarded Moodle badge.
 *
 * @property id badge definition identifier.
 * @property name display name of the badge.
 * @property picture URL of the badge image.
 * @property url public URL to the issued badge verification page.
 */
data class Badge(
  val id: Int,
  val name: String,
  val picture: String?,
  val url: String,
)
