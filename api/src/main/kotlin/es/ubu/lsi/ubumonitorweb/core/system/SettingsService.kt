/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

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
 * @see SystemController
 */
@Service
class SettingsService(
  private val mapper: YAMLMapper,
  properties: SystemProperties,
) {
  private val logger = KotlinLogging.logger {}
  private val settingsFile: File = properties.resolvedSettingsFile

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
  fun getSettings(): Map<String, Any> {
    if (!settingsFile.exists()) {
      return emptyMap()
    }

    return runCatching {
      mapper.readValue<Map<String, Any>>(settingsFile).also {
        logger.debug { "Settings read from: '$settingsFile'." }
      }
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
    logger.debug { "Writing settings to '$settingsFile': '$settings'." }
    runCatching {
      settingsFile.parentFile?.mkdirs()
      mapper.writeValue(settingsFile, settings)
      logger.debug { "Settings written to: '$settingsFile'." }
    }.onFailure {
      logger.error(it) { "Error writing settings to: '$settingsFile'." }
    }
  }
}
