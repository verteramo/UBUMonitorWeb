/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Centralized project metadata loaded from `classpath:project.json`.
 *
 * @property group Maven/Gradle group identifier for the project.
 * @property name internal project name.
 * @property shortName abbreviated project name used for compact labels or identifiers.
 * @property displayName human-readable application title shown in the UI.
 * @property version current semantic version of the application.
 * @property description brief summary of the application's purpose.
 * @property license license identifier under which the project is distributed.
 * @property repository URL of the project's source code repository.
 * @property authors list of project authors or maintainers.
 * @property serviceBaseUrl base URL path prefix used to mount REST controller endpoints.
 * @property scheme custom URI scheme registered for deep-linking (e.g., SSO callbacks).
 */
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
