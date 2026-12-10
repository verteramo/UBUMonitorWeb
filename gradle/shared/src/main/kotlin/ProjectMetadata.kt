/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package shared

import java.io.Serializable

/**
 * Centralized project metadata and module configuration loaded from root `project.json`.
 *
 * Shared across Gradle build scripts and the Spring Boot backend classpath.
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
  val gradleDir: String,
  val serviceDir: String,
  val clientDir: String,
  val tauriDir: String,
  val serviceBaseUrl: String,
  val callbackEvent: String,
  val callbackParam: String,
  val callbackScheme: String,
  val callbackComponent: String,
) : Serializable
