/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.stereotype.Component
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue
import java.util.regex.Pattern
import java.util.regex.PatternSyntaxException

/**
 * Single source of truth registry for log record parsing templates.
 *
 * Aggregates, deduplicates, and compiles templates from multiple YAML sources:
 * 1. **Internal resources**: Bundled resources configured via [LogRecordProperties.internalTemplateResources]
 *    providing default templates.
 * 2. **External files**: Optional files configured via [LogRecordProperties.templateFiles], allowing
 *    modular overrides or custom additions for specific Moodle plugins without recompiling the application.
 *
 * Templates are initially merged as raw regex strings to guarantee deduplication before being compiled into
 * [Pattern] instances, optimizing memory and startup performance.
 *
 * @param properties log record configuration properties.
 * @param mapper mapper for deserialization.
 *
 * @see LogRecordProperties
 */
@Component
@EnableConfigurationProperties(LogRecordProperties::class)
class LogTemplateRegistry(
  properties: LogRecordProperties,
  mapper: YAMLMapper,
) {
  /**
   * Nested map structure associating `component -> event -> set of templates`.
   * Used for both raw regex strings and compiled [Pattern] collections.
   */
  typealias TemplateCollection<T> = Map<String, Map<String, Set<T>>>

  private val logger = KotlinLogging.logger {}

  /**
   * Merged and compiled collection of unique [Pattern] templates.
   */
  val templates: TemplateCollection<Pattern> =
    run {
      // Load bundled raw regex strings from classpath resources.
      val internalCollections =
        properties.internalTemplateResources.mapNotNull { resource ->
          if (!resource.exists()) {
            logger.warn { "Internal template resource not found: '${resource.description}'" }
            null
          } else {
            resource.inputStream.use { mapper.readValue<TemplateCollection<String>>(it) }.also { collection ->
              logger.info {
                val count = collection.values.sumOf { events -> events.values.sumOf { it.size } }
                "Loaded '$count' templates from internal resource '${resource.description}'"
              }
            }
          }
        }

      // Load external override/extension raw regex strings from the configured files.
      val externalCollections =
        properties.templateFiles.mapNotNull { file ->
          if (!file.exists()) {
            logger.warn { "External template file not found: '${file.absolutePath}'" }
            null
          } else {
            mapper.readValue<TemplateCollection<String>>(file).also { collection ->
              logger.info {
                val count = collection.values.sumOf { events -> events.values.sumOf { it.size } }
                "Loaded '$count' templates from external file '${file.absolutePath}'"
              }
            }
          }
        }

      // Merge and deduplicate raw regex strings, then compile the unique patterns.
      buildMap {
        (internalCollections + externalCollections).forEach { collection ->
          collection.forEach { (component, events) ->
            events.forEach { (event, templates) ->
              getOrPut(component) { mutableMapOf() }.getOrPut(event) { mutableSetOf() }.addAll(templates)
            }
          }
        }
      }.mapValues { (component, events) ->
        events.mapValues { (event, templates) ->
          templates.mapNotNullTo(mutableSetOf()) { template ->
            try {
              Pattern.compile(template)
            } catch (ex: PatternSyntaxException) {
              logger.warn { "Invalid template '$template' for ['$component', '$event']: '${ex.description}'" }
              null
            }
          }
        }
      }.also { collections ->
        logger.info {
          val totalEvents = collections.values.sumOf { it.size }
          val totalPatterns = collections.values.sumOf { events -> events.values.sumOf { it.size } }
          "Initialized with '$totalPatterns' unique patterns across '$totalEvents' events ('${collections.size}' components)"
        }
      }
    }
}
