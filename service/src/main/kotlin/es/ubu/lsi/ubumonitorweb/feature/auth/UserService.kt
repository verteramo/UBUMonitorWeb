/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.crypto.CipherStrategy
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.persistence.DocumentRepository
import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.persistence.SiteDocument
import es.ubu.lsi.ubumonitorweb.persistence.UserDocument
import org.springframework.stereotype.Service
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue

/**
 * Service for managing global user data and site-scoped encrypted vaults.
 *
 * User records are identified by [User.uid], a cryptographic digest of the normalized email for
 * cross-platform identification across different Moodle instances, falling back to `siteUrl|id`
 * when Moodle omits the email address. Site vaults are isolated per `(uid, siteUrl)` combination
 * under a deterministic SHA-256 key.
 *
 * @param mapper mapper used to serialize and deserialize encrypted vault payloads.
 * @param cipherStrategy symmetric cipher strategy for encrypting and decrypting sensitive user data.
 * @param users storage-agnostic repository for [UserDocument] records.
 * @param sites storage-agnostic repository for [SiteDocument] records.
 *
 * @see User
 * @see UserDocument
 * @see SiteDocument
 * @see DocumentRepository
 * @see CipherStrategy
 * @see CryptoExtensions
 */
@Service
@Loggable(logArgs = false)
class UserService(
  private val mapper: YAMLMapper,
  private val cipherStrategy: CipherStrategy,
  private val users: DocumentRepository<UserDocument>,
  private val sites: DocumentRepository<SiteDocument>,
) {
  /**
   * Computes the deterministic 64-character SHA-256 site identifier for [uid] and [siteUrl].
   *
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @param siteUrl base URL of the Moodle site.
   * @return deterministic SHA-256 hex digest identifying the site record.
   */
  private fun computeSiteId(
    uid: String,
    siteUrl: String,
  ): String = "$uid|${siteUrl.trimEnd('/')}".sha256().hexString

  /**
   * Finds an existing [UserDocument] by canonical [uid] identifier, or persists and returns a new one
   * if none exists.
   *
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @return existing or newly created [UserDocument].
   */
  private fun findOrCreateUser(uid: String): UserDocument =
    users.findById(uid) ?: UserDocument(id = uid).also(users::save)

  /**
   * Decrypts and deserializes [SiteDocument.Vault] for user [uid] on [siteUrl]
   * using a SHA-256 key derived from [token].
   *
   * @param uid hex-encoded SHA-256 canonical user identifier.
   * @param siteUrl base URL of the target Moodle site.
   * @param token Moodle web service token used to derive the decryption key.
   * @return decrypted [SiteDocument.Vault], or `null` if absent or decryption fails.
   */
  fun getVault(
    uid: String,
    siteUrl: String,
    token: String,
  ): SiteDocument.Vault? =
    runCatching {
      val siteId = computeSiteId(uid, siteUrl)
      sites.findById(siteId)?.vault?.let { encrypted ->
        cipherStrategy.decrypt(encrypted, token.sha256()).let { bytes ->
          mapper.readValue<SiteDocument.Vault>(bytes)
        }
      }
    }.getOrNull()

  /**
   * Serializes, encrypts, and persists [newVault] for [user] on its active Moodle site
   * using a SHA-256 key derived from [token].
   *
   * Ensures the parent [UserDocument] exists before persisting the site-scoped [SiteDocument].
   *
   * @param user authenticated domain user.
   * @param newVault vault payload to encrypt and store.
   * @param token Moodle web service token used to derive the encryption key.
   */
  fun setVault(
    user: User,
    newVault: SiteDocument.Vault,
    token: String,
  ) {
    runCatching {
      findOrCreateUser(user.uid)
      val siteId = computeSiteId(user.uid, user.siteUrl)
      val encrypted = cipherStrategy.encrypt(mapper.writeValueAsBytes(newVault), token.sha256())

      val siteDocument = sites.findById(siteId) ?: SiteDocument(id = siteId, userId = user.uid)
      siteDocument.vault = encrypted
      sites.save(siteDocument)
    }.onFailure {
      it.printStackTrace()
    }
  }

  /**
   * Retrieves the stored global key-value map for [user], returning an empty mutable map if none exists.
   *
   * @param user authenticated domain user.
   * @return mutable map of user storage entries.
   */
  fun getStorage(user: User): MutableMap<String, Any> =
    findOrCreateUser(user.uid).storage?.toMutableMap() ?: mutableMapOf()

  /**
   * Persists the global [storage] map for [user] as an embedded document.
   *
   * @param user authenticated domain user.
   * @param storage user key-value storage map to store.
   */
  fun setStorage(
    user: User,
    storage: Map<String, Any>,
  ) {
    findOrCreateUser(user.uid).let {
      it.storage = storage
      users.save(it)
    }
  }
}
