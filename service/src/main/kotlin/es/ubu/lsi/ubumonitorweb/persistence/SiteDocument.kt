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
 * Nitrite document for persisting site-scoped encrypted session vaults per user.
 *
 * @property id deterministic 64-character SHA-256 hex digest of `"$userId|$normalizedSiteUrl"`.
 * @property userId canonical SHA-256 identifier of the owning [UserDocument].
 * @property vault encrypted binary blob storing the serialized [Vault].
 *
 * @see UserDocument
 * @see CourseDocument
 */
@Entity(
  value = "sites",
  indices = [
    Index(fields = ["userId"], type = IndexType.NON_UNIQUE),
  ],
)
class SiteDocument(
  @Id var id: String = "",
  var userId: String = "",
  var vault: ByteArray? = null,
) {
  /**
   * Data class for encapsulating sensitive session artifacts persisted in encrypted form.
   *
   * @property cookie cached Moodle HTTP session cookie.
   * @property privateToken Moodle private token used for mobile autologin requests.
   */
  data class Vault(
    val cookie: Cookie,
    val privateToken: String,
  ) {
    /**
     * Data class for representing a serializable HTTP session cookie.
     *
     * @property name cookie name (e.g., `MoodleSession`).
     * @property value cookie value.
     * @property domain cookie target domain.
     * @property path cookie target path.
     * @property isSecure whether cookie requires HTTPS transport.
     */
    data class Cookie(
      val name: String,
      val value: String,
      val domain: String,
      val path: String,
      val isSecure: Boolean,
    )
  }
}
