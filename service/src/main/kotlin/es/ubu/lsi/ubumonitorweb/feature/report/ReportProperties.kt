/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.report

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.core.io.Resource
import java.io.File
import java.util.regex.Pattern

/**
 * Configuration properties for log entry parsing and attribute mapping.
 *
 * Bound to the `umw.feature.report` configuration prefix.
 *
 * @property templateFiles list of external YAML files containing additional or override log parsing templates.
 * @property booleanPrefixes list of attribute name prefixes used to coerce values into booleans (e.g., `is`, `has`).
 * @property internalTemplateResources list of bundled Spring [Resource] locations providing default log parsing templates.
 * @property replacements ordered map of compiled [Pattern] rules to replacement strings applied sequentially to normalize log descriptions before matching.
 *
 * @see LogTemplateRegistry
 * @see LogMapper
 */

@ConfigurationProperties("umw.feature.report")
data class ReportProperties(
  val templateFiles: List<File> = emptyList(),
  val booleanPrefixes: List<String> = emptyList(),
  val internalTemplateResources: List<Resource> = emptyList(),
  val replacements: Map<Pattern, String> = emptyMap(),
)
