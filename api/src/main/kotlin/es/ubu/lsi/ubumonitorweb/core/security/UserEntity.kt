/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table

/**
 * JPA entity for persisting user data.
 *
 * @see UserRepository
 * @see UserService
 */
@Entity
@Table(name = "users")
class UserEntity {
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
     * @property isSecure whether the cookie requires HTTPS transport.
     */
    data class Cookie(
      val name: String,
      val value: String,
      val domain: String,
      val path: String,
      val isSecure: Boolean,
    )
  }

  /**
   * Hex digest identifying the user across platforms via their normalized email. If unavailable, it falls back
   * to the site URL and user ID to ensure uniqueness within a single platform.
   *
   * @see UserService.getId
   * @see UserService.getIdHash
   */
  @Id
  @Column(nullable = false, length = 64)
  var id: String? = null

  /**
   * Encrypted binary blob storing the serialized [Vault].
   */
  @Column(nullable = false, columnDefinition = "BLOB")
  var vault: ByteArray? = null

  /**
   * Serialized user preferences payload.
   */
  @Column(columnDefinition = "TEXT")
  var preferences: String? = null
}
