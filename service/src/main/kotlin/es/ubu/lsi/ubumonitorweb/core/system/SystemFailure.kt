/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.h2.api.ErrorCode
import org.h2.jdbc.JdbcSQLNonTransientConnectionException
import org.springframework.boot.context.event.ApplicationFailedEvent
import org.springframework.boot.web.server.PortInUseException
import org.springframework.context.ApplicationListener
import kotlin.system.exitProcess

/**
 * Categorizes fatal application startup failures into deterministic exit codes and user-facing error messages.
 *
 * Acts as a Spring [ApplicationListener] for [ApplicationFailedEvent] to intercept startup exceptions
 * cleanly, write the formatted message exclusively to `stderr`, close any partially initialized
 * application context, and terminate the process with the corresponding exit code.
 *
 * @property code process exit code associated with the failure condition.
 * @property formatMessage function generating a clean, user-friendly error message from the matched cause.
 * @property matches predicate determining whether a given [Throwable] in the cause chain corresponds to this failure.
 */
enum class SystemFailure(
  private val code: Int,
  private val formatMessage: (Throwable) -> String,
  private val matches: (Throwable) -> Boolean,
) {
  /**
   * Indicates that the embedded H2 database file is locked by another active instance of the application.
   */
  DATABASE_LOCKED(
    code = 20,
    formatMessage = {
      """
      Unable to start: the local database is already in use by another running instance.
      Please close all other instances of the application and try again.
      """.trimIndent()
    },
    matches = { it is JdbcSQLNonTransientConnectionException && it.errorCode == ErrorCode.DATABASE_ALREADY_OPEN_1 },
  ),

  /**
   * Indicates that the configured HTTP server port is already bound by another process.
   */
  PORT_IN_USE(
    code = 21,
    formatMessage = { cause ->
      val port = (cause as? PortInUseException)?.port?.let { " (port $it)" }.orEmpty()
      """
      Unable to start: the network port$port is already in use by another application.
      Please close the conflicting process or change the server port and try again.
      """.trimIndent()
    },
    matches = { it is PortInUseException },
  ),

  /**
   * Fallback category for unhandled or unexpected errors encountered during application initialization.
   */
  UNKNOWN(
    code = 1,
    formatMessage = {
      "Unable to start: an unexpected error occurred during application startup."
    },
    matches = { false },
  ),
  ;

  companion object : ApplicationListener<ApplicationFailedEvent> {
    /**
     * Traverses the causal chain of [root] to identify the first matching [SystemFailure].
     *
     * @param root top-level exception thrown during application startup.
     * @return a [Pair] containing the formatted user-facing error message and its corresponding exit code,
     * falling back to [UNKNOWN] if no specific failure condition matches.
     */
    fun resolve(root: Throwable): Pair<String, Int> =
      generateSequence(root) { it.cause }.firstNotNullOfOrNull { cause ->
        entries.firstOrNull { it.matches(cause) }?.let { Pair(it.formatMessage(cause), it.code) }
      } ?: UNKNOWN.let { Pair(it.formatMessage(root), it.code) }

    /**
     * Handles an [ApplicationFailedEvent] by resolving the root failure, printing the clean message
     * to `stderr`, closing the partially initialized context if present, and exiting with the resolved code.
     *
     * @param event startup failure event published by Spring Boot.
     */
    override fun onApplicationEvent(event: ApplicationFailedEvent) {
      resolve(event.exception).let { (message, code) ->
        System.err.println(message)
        event.applicationContext?.close()
        exitProcess(code)
      }
    }
  }
}
