/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.core.crypto.CipherStrategy
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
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
@Loggable(logArgs = false)
class UserService(
  private val mapper: YAMLMapper,
  private val cipherStrategy: CipherStrategy,
  private val userRepository: UserRepository,
) {
  /**
   * Finds existing [UserEntity] by canonical [uid] identifier, or instantiates a new transient
   * entity if none exists.
   *
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @return existing or newly initialized [UserEntity].
   */
  private fun findOrCreate(uid: String): UserEntity = userRepository.findById(uid).orElseGet { UserEntity(uid) }

  /**
   * Decrypts and deserializes [UserEntity.Vault] for user identified by [uid]
   * using SHA-256 key derived from [token].
   *
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @param token Moodle web service token used to derive decryption key.
   * @return decrypted [UserEntity.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    uid: String,
    token: String,
  ): UserEntity.Vault? =
    runCatching {
      findOrCreate(uid).vault?.let {
        cipherStrategy.decrypt(it, token.sha256()).let { bytes ->
          mapper.readValue<UserEntity.Vault>(bytes)
        }
      }
    }.getOrNull()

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
        findOrCreate(user.uid).let {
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
    findOrCreate(user.uid).storage?.let {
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
    findOrCreate(user.uid).let {
      it.storage = mapper.writeValueAsString(storage)
      userRepository.save(it)
    }
  }
}
