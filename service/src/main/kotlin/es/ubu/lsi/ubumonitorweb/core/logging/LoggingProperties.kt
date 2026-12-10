/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logging

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Configuration properties governing sensitive data redaction across application logs.
 *
 * @property redactedParams parameter, property, or JSON field names to redact (case-insensitive).
 * @property redactedHeaders HTTP header names whose entire values are redacted (case-insensitive).
 * @property mask literal replacement token used to obscure sensitive values.
 */
@ConfigurationProperties("umw.logging")
data class LoggingProperties(
  val redactedParams: Set<String> = emptySet(),
  val redactedHeaders: Set<String> = emptySet(),
  val mask: String = "<redacted>",
) {
  /** Lowercase normalized set of [redactedParams] for case-insensitive lookups. */
  val lcRedactedParams: Set<String> = redactedParams.mapTo(HashSet()) { it.lowercase() }

  /** Lowercase normalized set of [redactedHeaders] for case-insensitive lookups. */
  val lcRedactedHeaders: Set<String> = redactedHeaders.mapTo(HashSet()) { it.lowercase() }
}
