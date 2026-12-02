/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.crypto.CipherStrategy
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.stereotype.Service
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue

/**
 * Service for managing user data and persistence.
 *
 * User records are identified by [User.uid], a cryptographic digest of the normalized email for
 * cross-platform identification across different Moodle instances, falling back to `siteUrl + id`
 * when Moodle omits the email address.
 *
 * @param mapper mapper used to serialize and deserialize user data.
 * @param cipherStrategy symmetric cipher strategy for encrypting and decrypting sensitive user data.
 * @param userRepository JPA repository for persisting [UserEntity] records.
 *
 * @see User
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
   * Finds existing [UserEntity] by canonical [hash] identifier, or instantiates a new transient
   * entity if none exists.
   *
   * @param hash hex-encoded SHA-256 canonical user identifier.
   * @return existing or newly initialized [UserEntity].
   */
  private fun findOrCreateByHash(hash: String): UserEntity =
    userRepository.findById(hash).orElseGet { UserEntity().apply { id = hash } }

  /**
   * Finds existing [UserEntity] for [user], or instantiates a new transient entity if none exists.
   *
   * @param user authenticated domain user.
   * @return existing or newly initialized [UserEntity].
   */
  private fun findOrCreate(user: User): UserEntity = findOrCreateByHash(user.uid)

  /**
   * Decrypts and deserializes [UserEntity.Vault] for user identified by [email], [siteUrl], and [userId]
   * using SHA-256 key derived from [token].
   *
   * @param email user email address, if available.
   * @param siteUrl base URL of Moodle site.
   * @param userId numeric Moodle user identifier.
   * @param token Moodle web service token used to derive decryption key.
   * @return decrypted [UserEntity.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    email: String?,
    siteUrl: String,
    userId: Int,
    token: String,
  ): UserEntity.Vault? =
    runCatching {
      findOrCreateByHash(User.computeUid(email, siteUrl, userId)).vault?.let {
        cipherStrategy.decrypt(it, token.sha256()).let { bytes ->
          mapper.readValue<UserEntity.Vault>(bytes)
        }
      }
    }.getOrNull()

  /**
   * Decrypts and deserializes [UserEntity.Vault] for [user] using SHA-256 key derived from [token].
   *
   * @param user authenticated domain user.
   * @param token Moodle web service token used to derive decryption key.
   * @return decrypted [UserEntity.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    user: User,
    token: String,
  ): UserEntity.Vault? = getVault(user.email, user.siteUrl, user.id, token)

  /**
   * Serializes, encrypts, and persists [newVault] for [user] using SHA-256 key derived from [token].
   *
   * @param user authenticated domain user.
   * @param newVault vault payload to encrypt and store.
   * @param token Moodle web service token used to derive encryption key.
   */
  fun setVault(
    user: User,
    newVault: UserEntity.Vault,
    token: String,
  ) {
    runCatching {
      cipherStrategy.encrypt(mapper.writeValueAsBytes(newVault), token.sha256()).let { encrypted ->
        findOrCreate(user).let {
          it.vault = encrypted
          userRepository.save(it)
        }
      }
    }.onFailure {
      it.printStackTrace()
    }
  }

  /**
   * Deserializes stored key-value map for [user], returning empty mutable map if none exist.
   *
   * @param user authenticated domain user.
   * @return mutable map of user storage entries.
   */
  fun getStorage(user: User): MutableMap<String, Any> =
    findOrCreate(user).storage?.let {
      mapper.readValue<MutableMap<String, Any>>(it)
    } ?: mutableMapOf()

  /**
   * Serializes and persists [storage] map for [user].
   *
   * @param user authenticated domain user.
   * @param storage user key-value storage map to serialize and store.
   */
  fun setStorage(
    user: User,
    storage: Map<String, Any>,
  ) {
    findOrCreate(user).let {
      it.storage = mapper.writeValueAsString(storage)
      userRepository.save(it)
    }
  }
}
