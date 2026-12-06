/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import java.util.regex.Pattern

/**
 * Sealed interface for representing the outcome of attempting to map a log record description using an Either-like hierarchy.
 *
 * Two outcomes are possible when mapping a log record:
 * 1. [Mapped]: The description matched a template and structured attributes were extracted.
 * 2. [Unmapped]: No template matched the description, returning the attempted templates for diagnostics.
 *
 * Unlike Kotlin's standard [Result], which requires encapsulating failures as exceptions, this sealed
 * interface treats unmapped log records as an expected domain outcome. Because log records are raw strings that may
 * vary across Moodle plugins or versions, avoiding exception instantiation and stack trace generation
 * prevents significant overhead during bulk log record processing.
 *
 * @see Result
 * @see LogRecordMapper
 */
sealed interface MappingResult {
  /**
   * Outcome for representing a successful log record mapping.
   *
   * @property attributes key-value map of typed attributes extracted from the log record description.
   */
  data class Mapped(
    val attributes: Map<String, Any>,
  ) : MappingResult

  /**
   * Outcome for representing an unsuccessful log record mapping where no template matched.
   *
   * @property description normalized log record description that failed to match.
   * @property patterns set of compiled [Pattern] templates evaluated for the component and event pair.
   */
  data class Unmapped(
    val description: String,
    val patterns: Set<Pattern>,
  ) : MappingResult
}
