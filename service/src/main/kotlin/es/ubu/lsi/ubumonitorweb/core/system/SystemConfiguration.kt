/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import es.ubu.lsi.ubumonitorweb.Application
import es.ubu.lsi.ubumonitorweb.domain.ProjectMetadata
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.annotation.ImportRuntimeHints
import org.springframework.core.io.ClassPathResource
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer
import tools.jackson.databind.json.JsonMapper
import tools.jackson.dataformat.csv.CsvMapper
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.kotlinModule
import tools.jackson.module.kotlin.readValue

/**
 * Configuration for registering system-wide infrastructure beans, MVC path prefixes,
 * native runtime hints, and enabling [SystemProperties].
 *
 * @see SystemProperties
 * @see ProjectMetadata
 * @see NativeProxyHintsRegistrar
 */
@Configuration
@EnableConfigurationProperties(
  SystemProperties::class,
  HttpProperties::class,
)
@ImportRuntimeHints(NativeProxyHintsRegistrar::class)
class SystemConfiguration {
  /**
   * Bean for providing centralized [ProjectMetadata] loaded from `classpath:project.json`.
   *
   * @param mapper Spring-managed [JsonMapper] configured with Kotlin and Jackson defaults.
   * @return deserialized [ProjectMetadata] instance.
   */
  @Bean
  fun projectMetadata(mapper: JsonMapper): ProjectMetadata =
    ClassPathResource("project.json").inputStream.use { mapper.readValue<ProjectMetadata>(it) }

  /**
   * Bean for prefixing all application [RestController] endpoints with [ProjectMetadata.serviceBaseUrl].
   *
   * @param metadata centralized project metadata defining the service base URL path.
   * @return configured [WebMvcConfigurer] instance.
   */
  @Bean
  fun webMvcConfigurer(metadata: ProjectMetadata): WebMvcConfigurer =
    object : WebMvcConfigurer {
      override fun configurePathMatch(configurer: PathMatchConfigurer) {
        configurer.addPathPrefix(metadata.serviceBaseUrl) { controllerType ->
          controllerType.isAnnotationPresent(RestController::class.java) &&
            controllerType.packageName.startsWith(
              Application::class.java.packageName,
            )
        }
      }
    }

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
