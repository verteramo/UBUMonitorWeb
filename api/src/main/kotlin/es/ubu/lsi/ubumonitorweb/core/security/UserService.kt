/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.crypto.CipherStrategy
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.stereotype.Service
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue

/**
 * Service for managing user data and persistence.
 *
 * User records are identified by a cryptographic digest of their normalized email, enabling cross-platform
 * identification across different Moodle instances. However, Moodle's email field is probably nullable for
 * privacy reasons (although it should logically be obtained when requesting the token owner's own information).
 * To respect this nullability, identification falls back to guaranteed fields (`siteUrl` + `userId`), ensuring
 * uniqueness within a single platform.
 *
 * @param mapper mapper used to serialize and deserialize user data.
 * @param cipherStrategy symmetric cipher strategy for encrypting and decrypting sensitive user data.
 * @param userRepository JPA repository for persisting [UserEntity] records.
 *
 * @see UserEntity
 * @see UserRepository
 * @see CipherStrategy
 * @see CryptoExtensions
 */
@Service
class UserService(
  private val mapper: YAMLMapper,
  private val cipherStrategy: CipherStrategy,
  private val userRepository: UserRepository,
) {
  /**
   * Builds the canonical identifier for a user from their normalized [email] for cross-platform
   * identification, falling back to guaranteed fields ([siteUrl] and [userId]) for single-platform
   * uniqueness if Moodle omits the email.
   *
   * @param email user email address, if available.
   * @param siteUrl base URL of the Moodle site.
   * @param userId numeric Moodle user identifier.
   * @return canonical user identifier string prior to hashing.
   */
  private fun getId(
    email: String?,
    siteUrl: String,
    userId: Int,
  ): String = email?.trim()?.lowercase()?.takeIf { it.isNotBlank() } ?: (siteUrl + userId.toString())

  /**
   * Finds an existing [UserEntity] by the hex-encoded SHA-256 digest of its canonical identifier,
   * or instantiates a new transient entity if none exists.
   *
   * @param email user email address, if available.
   * @param siteUrl base URL of the Moodle site.
   * @param userId numeric Moodle user identifier.
   * @return existing or newly initialized [UserEntity].
   */
  private fun findOrCreate(
    email: String?,
    siteUrl: String,
    userId: Int,
  ): UserEntity =
    getId(email, siteUrl, userId).sha256().hexString.let { hash ->
      userRepository.findById(hash).orElseGet { UserEntity().apply { id = hash } }
    }

  /**
   * Decrypts and deserializes the [UserEntity.Vault] for the user identified by [email], [siteUrl], and [userId]
   * using a SHA-256 key derived from [token].
   *
   * @param email user email address, if available.
   * @param siteUrl base URL of the Moodle site.
   * @param userId numeric Moodle user identifier.
   * @param token Moodle web service token used to derive the decryption key.
   * @return decrypted [UserEntity.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    email: String?,
    siteUrl: String,
    userId: Int,
    token: String,
  ): UserEntity.Vault? =
    runCatching {
      findOrCreate(email, siteUrl, userId).vault?.let {
        cipherStrategy.decrypt(it, token.sha256()).let { bytes ->
          mapper.readValue<UserEntity.Vault>(bytes)
        }
      }
    }.getOrNull()

  /**
   * Decrypts and deserializes the [UserEntity.Vault] for [user] using a SHA-256 key derived from [token].
   *
   * @param user authenticated domain user.
   * @param token Moodle web service token used to derive the decryption key.
   * @return decrypted [UserEntity.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    user: User,
    token: String,
  ): UserEntity.Vault? = getVault(user.email, user.siteUrl, user.id, token)

  /**
   * Serializes, encrypts, and persists [newVault] for [user] using a SHA-256 key derived from [token].
   *
   * @param user authenticated domain user.
   * @param newVault vault payload to encrypt and store.
   * @param token Moodle web service token used to derive the encryption key.
   */
  fun setVault(
    user: User,
    newVault: UserEntity.Vault,
    token: String,
  ) {
    runCatching {
      cipherStrategy.encrypt(mapper.writeValueAsBytes(newVault), token.sha256()).let { encrypted ->
        findOrCreate(user.email, user.siteUrl, user.id).let {
          it.vault = encrypted
          userRepository.save(it)
        }
      }
    }.onFailure {
      it.printStackTrace()
    }
  }

  /**
   * Deserializes the stored preferences map for [user], returning an empty mutable map if none exist.
   *
   * @param user authenticated domain user.
   * @return mutable map of user preferences.
   */
  fun getPreferences(user: User): MutableMap<String, Any> =
    findOrCreate(user.email, user.siteUrl, user.id).preferences?.let {
      mapper.readValue<MutableMap<String, Any>>(it)
    } ?: mutableMapOf()

  /**
   * Serializes and persists [preferences] for [user].
   *
   * @param user authenticated domain user.
   * @param preferences user preferences map to serialize and store.
   */
  fun setPreferences(
    user: User,
    preferences: Map<String, Any>,
  ) {
    findOrCreate(user.email, user.siteUrl, user.id).let {
      it.preferences = mapper.writeValueAsString(preferences)
      userRepository.save(it)
    }
  }
}
