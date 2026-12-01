/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package core

import org.gradle.api.Project
import tools.jackson.core.type.TypeReference
import tools.jackson.databind.DeserializationFeature
import tools.jackson.databind.json.JsonMapper
import java.io.Serializable
import java.util.Properties

/**
 * Centralizes project metadata, module directories, and derived identifiers
 * loaded from `gradle.properties` under the `project.` prefix.
 *
 * Implements [Serializable] so instances can be safely captured by tasks
 * when Gradle's configuration cache is enabled.
 *
 * @property name Technical package identifier (e.g., `ubumonitorweb`).
 * @property displayName Human-readable application name (e.g., `UBUMonitorWeb`).
 * @property shortName Abbreviated identifier used for schemes and prefixes (e.g., `umw`).
 * @property version Semantic version shared across Gradle, npm, and Cargo.
 * @property group Maven group / reverse-domain organization prefix.
 * @property description Brief summary of the project.
 * @property license SPDX license identifier.
 * @property repository Source control repository URL.
 * @property author Primary project author.
 * @property serviceDir Relative directory path of the backend service module.
 * @property clientDir Relative directory path of the frontend client module.
 * @property tauriDir Relative directory path of the Tauri desktop shell module.
 * @property serviceBaseUrl Base URL path exposed by the backend service (e.g., `/api`).
 * @property serviceSiteHeader Custom HTTP header carrying the target Moodle site URL.
 * @property callbackEvent Tauri IPC event name emitted when a desktop deep-link URL arrives.
 * @property callbackComponent Hash/route path receiving protocol callbacks (e.g., `/#/login`).
 * @property callbackParam Query parameter name carrying the callback payload (e.g., `link`).
 */
data class ProjectMetadata(
  val name: String,
  val displayName: String,
  val shortName: String,
  val version: String,
  val group: String,
  val description: String,
  val license: String,
  val repository: String,
  val author: String,
  val serviceDir: String,
  val clientDir: String,
  val tauriDir: String,
  val serviceBaseUrl: String,
  val serviceSiteHeader: String,
  val callbackEvent: String,
  val callbackComponent: String,
  val callbackParam: String,
) : Serializable {
  /** Reverse-DNS application identifier used by Tauri (`<group>.<name>`). */
  val identifier: String = "$group.$name"

  /** Base binary name for the native backend sidecar (`<shortName>-<serviceDir>`). */
  val sidecarName: String = "$shortName-$serviceDir"

  /** Custom URI scheme registered for desktop deep linking. */
  val desktopScheme: String = shortName

  /** Custom URI protocol handler registered in the PWA web manifest. */
  val pwaScheme: String = "web+$shortName"

  /**
   * Serializes all metadata properties into a flat key-value map suitable
   * for Gradle task `inputs.properties(...)` up-to-date checks.
   */
  fun asInputMap(): Map<String, String> =
    JsonMapper.shared().convertValue(this, object : TypeReference<Map<String, String>>() {})
}

/**
 * Resolves a [ProjectMetadata] instance from `gradle.properties` using UTF-8 encoding
 * under the `project.` prefix.
 *
 * Unknown `project.*` properties are ignored during deserialization.
 */
fun Project.projectMetadata(): ProjectMetadata {
  val propsFile = rootProject.file("gradle.properties")
  val rawProps = Properties()
  if (propsFile.exists()) {
    propsFile.bufferedReader(Charsets.UTF_8).use { rawProps.load(it) }
  }

  val prefix = "project."
  val props =
    rawProps
      .stringPropertyNames()
      .filter { it.startsWith(prefix) }
      .associate { key -> key.removePrefix(prefix) to rawProps.getProperty(key) }

  val mapper = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build()

  return mapper.convertValue(props, ProjectMetadata::class.java)
}
