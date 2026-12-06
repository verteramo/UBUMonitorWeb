/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package shared

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import java.io.Serializable

/**
 * Centralized project metadata and module configuration loaded from root `project.json`.
 *
 * Shared across Gradle build scripts and the Spring Boot backend classpath.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
data class ProjectMetadata(
  val name: String,
  val shortName: String,
  val displayName: String,
  val version: String,
  val group: String,
  val identifier: String,
  val sidecarName: String,
  val desktopScheme: String,
  val pwaScheme: String,
  val description: String,
  val license: String,
  val repository: String,
  val authors: List<String>,
  val serviceDir: String,
  val clientDir: String,
  val tauriDir: String,
  val serviceBaseUrl: String,
  val callbackEvent: String,
  val callbackComponent: String,
  val callbackParam: String,
) : Serializable
