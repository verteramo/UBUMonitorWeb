/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Metadata describing a persisted course dataset snapshot.
 *
 * @property name user-defined snapshot name.
 * @property timestamp Unix epoch timestamp in seconds when the snapshot was saved.
 */
data class Snapshot(
  val name: String,
  val timestamp: Long,
)
