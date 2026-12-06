/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing a parsed Moodle activity log record.
 *
 * @property timestamp Unix epoch timestamp in seconds of the logged event.
 * @property component Moodle component or plugin that emitted the log event.
 * @property event human-readable name of the logged event.
 * @property origin request origin source (e.g., `web`, `ws`, `cli`, `restore`).
 * @property ipAddress client IP address from which the action originated.
 * @property attributes structured key-value attributes extracted from the log description.
 */
data class LogRecord(
  val timestamp: Long,
  val component: String,
  val event: String,
  val origin: String,
  val ipAddress: String,
  val attributes: Map<String, Any>,
)
