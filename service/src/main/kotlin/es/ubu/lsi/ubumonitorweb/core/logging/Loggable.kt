/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logging

/**
 * Marks a class or method for automatic entry, exit, duration, and failure tracing
 * with sensitive parameter redaction.
 *
 * @property logArgs whether method arguments are formatted and logged on entry.
 * @property logResult whether the return value is formatted and logged on exit.
 */
@Target(AnnotationTarget.CLASS, AnnotationTarget.FUNCTION)
@Retention(AnnotationRetention.RUNTIME)
annotation class Loggable(
  val logArgs: Boolean = true,
  val logResult: Boolean = false,
)
