/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Aggregated course dataset snapshot returned to the frontend in a single request.
 *
 * Sub-resources that Moodle denies with `403 Forbidden` degrade gracefully to empty lists
 * while preserving the synchronization timestamp in Caffeine.
 *
 * @property participants enrolled course participants (empty if access is forbidden).
 * @property sections structural sections and modules of the course (empty if access is forbidden).
 * @property logEntries parsed course activity log records (empty if access is forbidden).
 * @property fetchedAt epoch timestamp in milliseconds when this dataset snapshot was synchronized.
 */
data class CourseDataset(
  val participants: List<Participant>,
  val sections: List<Section>,
  val logEntries: List<LogEntry>,
  val fetchedAt: Long,
)
