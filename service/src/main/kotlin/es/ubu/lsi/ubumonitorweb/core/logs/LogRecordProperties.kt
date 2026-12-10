/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.core.io.Resource
import java.io.File
import java.util.regex.Pattern

/**
 * Configuration properties for log record parsing and attribute mapping.
 *
 * Bound to the `umw.logs` configuration prefix.
 *
 * @property templateFiles list of external YAML files containing additional or override log record parsing templates.
 * @property booleanPrefixes list of attribute name prefixes used to coerce values into booleans (e.g., `is`, `has`).
 * @property internalTemplateResources list of bundled Spring [Resource] locations providing default log record parsing templates.
 * @property replacements ordered map of compiled [Pattern] rules to replacement strings applied sequentially to normalize log record descriptions before matching.
 *
 * @see LogTemplateRegistry
 * @see LogRecordMapper
 */
@ConfigurationProperties("umw.logs")
data class LogRecordProperties(
  val templateFiles: List<File> = emptyList(),
  val booleanPrefixes: List<String> = emptyList(),
  val internalTemplateResources: List<Resource> = emptyList(),
  val replacements: Map<Pattern, String> = emptyMap(),
)
