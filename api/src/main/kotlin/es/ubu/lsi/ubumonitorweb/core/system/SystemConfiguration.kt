/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import tools.jackson.dataformat.csv.CsvMapper
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.kotlinModule

/**
 * Configuration for registering system-wide infrastructure beans and enabling [SystemProperties].
 *
 * @see SystemProperties
 */
@Configuration
@EnableConfigurationProperties(SystemProperties::class)
class SystemConfiguration {
  /**
   * Bean for providing a shared [CsvMapper] configured with Kotlin module support.
   *
   * @return configured [CsvMapper] instance.
   */
  @Bean
  fun csvMapper(): CsvMapper = CsvMapper.builder().addModule(kotlinModule()).build()

  /**
   * Bean for providing a shared [YAMLMapper] with automatic classpath module registration.
   *
   * @return configured [YAMLMapper] instance.
   */
  @Bean
  fun yamlMapper(): YAMLMapper = YAMLMapper.builder().findAndAddModules().build()
}
