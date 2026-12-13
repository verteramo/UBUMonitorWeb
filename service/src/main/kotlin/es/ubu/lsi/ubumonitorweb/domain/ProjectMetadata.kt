/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

data class ProjectMetadata(
  val group: String,
  val name: String,
  val shortName: String,
  val displayName: String,
  val version: String,
  val description: String,
  val license: String,
  val repository: String,
  val authors: List<String>,
  val serviceBaseUrl: String,
  val scheme: String,
)
