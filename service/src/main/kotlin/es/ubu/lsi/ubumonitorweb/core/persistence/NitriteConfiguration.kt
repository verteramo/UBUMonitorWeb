/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.persistence

import es.ubu.lsi.ubumonitorweb.core.system.SystemProperties
import org.dizitart.no2.Nitrite
import org.dizitart.no2.mapper.jackson.JacksonMapperModule
import org.dizitart.no2.mvstore.MVStoreModule
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import tools.jackson.module.kotlin.kotlinModule
import java.nio.file.Files
import java.nio.file.Path

/**
 * Spring configuration for bootstrapping and gracefully closing the embedded [Nitrite] database.
 */
@Configuration
@EnableConfigurationProperties(
  NitriteProperties::class,
)
class NitriteConfiguration {
  /**
   * Creates and opens the embedded [Nitrite] database backed by H2 MVStore,
   * ensuring graceful shutdown when the application context closes.
   *
   * @param properties persistence configuration properties (`umw.core.persistence`).
   * @param systemProperties system path properties providing the base directory.
   * @return initialized [Nitrite] database instance.
   */
  @Bean(destroyMethod = "close")
  fun nitriteDatabase(
    properties: NitriteProperties,
    systemProperties: SystemProperties,
  ): Nitrite {
    val dbPath = Path.of(systemProperties.baseDirectory.absolutePath, properties.fileName)
    dbPath.parent?.let(Files::createDirectories)

    val storeModule =
      MVStoreModule
        .withConfig()
        .filePath(dbPath.toFile())
        .compress(properties.compress)
        .build()

    return Nitrite
      .builder()
      .loadModule(storeModule)
      .loadModule(JacksonMapperModule(kotlinModule()))
      .openOrCreate()
  }
}
