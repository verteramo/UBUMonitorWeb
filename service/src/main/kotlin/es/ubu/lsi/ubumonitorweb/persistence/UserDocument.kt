/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.persistence

import org.dizitart.no2.repository.annotations.Entity
import org.dizitart.no2.repository.annotations.Id

/**
 * Nitrite document for persisting global user data shared across Moodle sites.
 *
 * @property id canonical 64-character SHA-256 hex digest identifying the user
 * (derived from normalized email, or `siteUrl|userId` as fallback when email is unavailable).
 * @property storage embedded global user key-value storage map.
 *
 * @see VaultDocument
 */
@Entity("users")
class UserDocument(
  @Id var id: String = "",
  var storage: Map<String, Any>? = null,
)
