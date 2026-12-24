/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.storage

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.system.SystemProperties
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.stereotype.Service
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue
import java.io.File

/**
 * Domain service responsible for reading and persisting application settings
 * in the configured YAML file under [SystemProperties.baseDirectory].
 *
 * @param mapper YAML mapper used to serialize and deserialize setting entries.
 * @param properties system configuration properties defining the settings file location.
 *
 * @see SystemProperties
 * @see StorageController
 */
@Service
@Loggable
class SettingsService(
  private val mapper: YAMLMapper,
  properties: SystemProperties,
) {
  private val logger = KotlinLogging.logger {}
  private val settingsFile: File = properties.baseDirectory.resolve(properties.settingsFileName)

  init {
    if (!settingsFile.exists()) {
      saveSettings(emptyMap())
      logger.info { "Settings file initialized at: '$settingsFile'." }
    }
  }

  /**
   * Retrieves current application settings from [settingsFile].
   *
   * @return map of persisted setting entries, or an empty map if absent or unreadable.
   */
  fun readSettings(): Map<String, Any> {
    if (!settingsFile.exists()) {
      return emptyMap()
    }

    return runCatching {
      mapper.readValue<Map<String, Any>>(settingsFile)
    }.onFailure {
      logger.error(it) { "Error reading settings from: '$settingsFile'." }
    }.getOrElse { emptyMap() }
  }

  /**
   * Serializes and persists [settings] into [settingsFile].
   *
   * @param settings map of setting entries to persist.
   */
  fun saveSettings(settings: Map<String, Any>) {
    runCatching {
      settingsFile.parentFile?.mkdirs()
      mapper.writeValue(settingsFile, settings)
    }.onFailure {
      logger.error(it) { "Error writing settings to: '$settingsFile'." }
    }
  }
}
