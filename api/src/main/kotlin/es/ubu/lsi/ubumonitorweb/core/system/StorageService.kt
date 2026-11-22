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

/**
 * Service for reading and writing global system key-value storage persisted in YAML file.
 *
 * Initializes parent directory and creates empty storage file on startup if absent.
 *
 * @param mapper YAML mapper used to serialize and deserialize system storage entries.
 * @param properties system configuration properties specifying storage file location.
 *
 * @see SystemProperties
 * @see SystemController
 */
@Service
class StorageService(
  private val mapper: YAMLMapper,
  private val properties: SystemProperties,
) {
  private val logger = KotlinLogging.logger {}

  init {
    properties.storageFile.let { file ->
      file.parentFile.let { dir ->
        if (dir.mkdirs()) {
          logger.info { "Base directory created: '$dir'." }
        }
      }

      if (!file.exists()) {
        mapper.writeValue(file, emptyMap<String, Any>())
        logger.info { "System storage file created: '$file'." }
      }
    }
  }

  /**
   * Reads system storage from [SystemProperties.storageFile], returning empty map if reading fails.
   *
   * @return map of system storage entries.
   */
  fun read(): Map<String, Any> =
    properties.storageFile.let { file ->
      runCatching {
        mapper.readValue<Map<String, Any>>(file).also {
          logger.debug { "System storage read from: '$file'." }
        }
      }.onFailure {
        logger.error(it) { "Error reading system storage from: '$file'." }
      }.getOrElse { emptyMap() }
    }

  /**
   * Serializes and writes [storage] to [SystemProperties.storageFile].
   *
   * @param storage map of system storage entries to persist.
   */
  fun write(storage: Map<String, Any>) {
    properties.storageFile.let { file ->
      logger.debug { "Writing system storage: '$storage'." }
      runCatching {
        mapper.writeValue(file, storage).also {
          logger.debug { "System storage written to: '$file'." }
        }
      }.onFailure {
        logger.error(it) { "Error writing system storage to: '$file'." }
      }
    }
  }
}
