/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.persistence

import org.dizitart.no2.index.IndexType
import org.dizitart.no2.repository.annotations.Entity
import org.dizitart.no2.repository.annotations.Id
import org.dizitart.no2.repository.annotations.Index

/**
 * Nitrite document for persisting named course dataset snapshots in encrypted form.
 *
 * @property id deterministic 64-character SHA-256 hex digest of `"$siteId|$courseId|$name"`.
 * @property siteId canonical SHA-256 identifier of the owning [SiteDocument].
 * @property courseId numeric Moodle course identifier.
 * @property name user-defined name identifying this snapshot.
 * @property timestamp Unix epoch timestamp in seconds when the snapshot was saved.
 * @property requiresPassphrase whether the snapshot was encrypted with a user-supplied passphrase
 *   instead of the session's remote secret.
 * @property payload encrypted binary blob storing the serialized course dataset snapshot.
 *
 * @see SiteDocument
 */
@Entity(
  value = "courses",
  indices = [
    Index(fields = ["siteId"], type = IndexType.NON_UNIQUE),
    Index(fields = ["siteId", "courseId"], type = IndexType.NON_UNIQUE),
  ],
)
class CourseDocument(
  @Id var id: String = "",
  var siteId: String = "",
  var courseId: Int = 0,
  var name: String = "",
  var timestamp: Long = 0L,
  var requiresPassphrase: Boolean = false,
  var payload: ByteArray? = null,
)
