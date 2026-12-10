/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import org.springframework.stereotype.Component
import java.util.regex.Pattern

/**
 * Mapper for extracting and typing attributes from Moodle log record descriptions.
 *
 * Before matching against compiled [Pattern] templates, raw descriptions are normalized sequentially
 * using the replacement rules configured in [LogRecordProperties.replacements].
 *
 * Extracted attribute values are automatically coerced according to the following rules:
 * - **Boolean**: If the attribute name starts with any prefix configured in
 *   [LogRecordProperties.booleanPrefixes] (e.g., `is`, `has`), `"1"` is mapped to `true` and any other value to `false`.
 * - **Fallback cascade**: Otherwise, values are parsed sequentially as [Int], [Double], or kept as [String].
 *
 * @param properties log record configuration properties.
 * @param templateRegistry in-memory registry of compiled log record templates.
 *
 * @see LogRecordProperties
 * @see LogTemplateRegistry
 * @see MappingResult
 */
@Component
class LogRecordMapper(
  private val properties: LogRecordProperties,
  private val templateRegistry: LogTemplateRegistry,
) {
  /**
   * Normalizes this raw log record description by sequentially applying all configured [LogRecordProperties.replacements].
   *
   * @return normalized log record description string ready for template matching.
   */
  private fun String.normalize(): String =
    properties.replacements.entries.fold(this) { acc, (pattern, replacement) ->
      pattern.matcher(acc).replaceAll(replacement)
    }

  /**
   * Matches this compiled [Pattern] against [description] and extracts all matched named capturing groups.
   *
   * @param description normalized log record description string to evaluate.
   * @return map of group names to their matched substrings, or `null` if the pattern does not match.
   */
  private fun Pattern.match(description: String): Map<String, String>? =
    matcher(description).takeIf { it.find() }?.let { matcher ->
      matcher
        .namedGroups()
        .keys
        .mapNotNull { name -> matcher.group(name)?.let { name to it } }
        .toMap()
    }

  /**
   * Maps attributes from a log record description based on matching compiled templates.
   *
   * @param component component name.
   * @param event event name.
   * @param description raw log record description string.
   * @return [MappingResult.Mapped] with typed attributes if a pattern matches, or [MappingResult.Unmapped] otherwise.
   */
  fun map(
    component: String,
    event: String,
    description: String,
  ): MappingResult =
    description.normalize().let {
      templateRegistry.templates[component]?.get(event).orEmpty().let { patterns ->
        patterns.firstNotNullOfOrNull { pattern ->
          pattern.match(it)?.let { attributes ->
            MappingResult.Mapped(
              attributes.mapValues { (key, value) ->
                // Coerce boolean-prefixed attributes (e.g., isCompleted) to Boolean;
                // otherwise cascade Int -> Double -> String.
                when {
                  properties.booleanPrefixes.any { prefix -> key.startsWith(prefix) } -> value == "1"
                  else -> value.toIntOrNull() ?: value.toDoubleOrNull() ?: value
                }
              },
            )
          }
        } ?: MappingResult.Unmapped(it, patterns)
      }
    }
}
