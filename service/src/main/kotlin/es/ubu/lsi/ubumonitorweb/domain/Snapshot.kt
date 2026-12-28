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
 * @property requiresPassphrase whether the snapshot was encrypted with a user-supplied passphrase
 *   instead of the session's remote secret.
 */
data class Snapshot(
  val name: String,
  val timestamp: Long,
  val requiresPassphrase: Boolean = false,
)
