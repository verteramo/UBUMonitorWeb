/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.core.crypto.CipherStrategy
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.hexString
import es.ubu.lsi.ubumonitorweb.core.crypto.CryptoExtensions.sha256
import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.core.persistence.DocumentRepository
import es.ubu.lsi.ubumonitorweb.domain.CourseDataset
import es.ubu.lsi.ubumonitorweb.domain.Snapshot
import es.ubu.lsi.ubumonitorweb.persistence.CourseDocument
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.web.server.ResponseStatusException
import tools.jackson.dataformat.yaml.YAMLMapper
import tools.jackson.module.kotlin.readValue
import java.time.Instant

/**
 * Service for persisting, querying, encrypting, decrypting, renaming, and deleting named
 * [CourseDataset] snapshots.
 *
 * @property courseCache cache component used to read active datasets before saving a snapshot.
 * @property mapper YAML mapper used to serialize and deserialize course dataset snapshots.
 * @property cipherStrategy symmetric cipher strategy used to encrypt and decrypt persisted snapshots.
 * @property courses storage-agnostic repository for [CourseDocument] records.
 *
 * @see SnapshotController
 * @see CourseService
 * @see CourseDocument
 * @see DocumentRepository
 */
@Service
@Loggable
class SnapshotService(
  private val courseCache: CourseCache,
  private val mapper: YAMLMapper,
  private val cipherStrategy: CipherStrategy,
  private val courses: DocumentRepository<CourseDocument>,
) {
  /**
   * Computes the deterministic 64-character SHA-256 site identifier for [uid] and [siteUrl].
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @return hexadecimal SHA-256 site identifier.
   */
  private fun computeSiteId(
    uid: String,
    siteUrl: String,
  ): String = "$uid|${siteUrl.trimEnd('/')}".sha256().hexString

  /**
   * Computes the deterministic 64-character SHA-256 snapshot identifier.
   *
   * @param siteId deterministic site identifier.
   * @param courseId Moodle course identifier.
   * @param name normalized snapshot name.
   * @return hexadecimal SHA-256 snapshot identifier.
   */
  private fun computeSnapshotId(
    siteId: String,
    courseId: Int,
    name: String,
  ): String = "$siteId|$courseId|$name".sha256().hexString

  /**
   * Returns all persisted snapshots grouped by Moodle course ID for [uid] and [siteUrl],
   * ordered by descending timestamp (newest first).
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @return map associating each course ID with its persisted [Snapshot] metadata list.
   */
  fun getSnapshotsByCourse(
    uid: String,
    siteUrl: String,
  ): Map<Int, List<Snapshot>> =
    courses
      .findBy("siteId", computeSiteId(uid, siteUrl))
      .groupBy(
        keySelector = { it.courseId },
        valueTransform = {
          Snapshot(
            name = it.name,
            timestamp = it.timestamp,
            requiresPassphrase = it.requiresPassphrase,
          )
        },
      ).mapValues { (_, list) -> list.sortedByDescending { it.timestamp } }

  /**
   * Persists the currently cached [CourseDataset] for [courseId] as an encrypted snapshot
   * named [name] and returns its metadata.
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @param courseId Moodle course identifier.
   * @param name user-defined snapshot name.
   * @param secret encryption secret used to derive the symmetric key.
   * @param requiresPassphrase whether [secret] is a user-supplied passphrase rather than the remote session secret.
   * @return saved [Snapshot] metadata with its Unix epoch timestamp in seconds.
   * @throws ResponseStatusException with `404 Not Found` if the course dataset is not currently cached.
   */
  fun saveSnapshot(
    uid: String,
    siteUrl: String,
    courseId: Int,
    name: String,
    secret: String,
    requiresPassphrase: Boolean,
  ): Snapshot {
    val dataset =
      courseCache.getCourseIfPresent(uid, courseId) ?: throw ResponseStatusException(
        HttpStatus.NOT_FOUND,
        "Course dataset not found in cache",
      )

    val siteId = computeSiteId(uid, siteUrl)
    val normalizedName = name.trim()
    val timestamp = Instant.now().epochSecond
    val documentId = computeSnapshotId(siteId, courseId, normalizedName)
    val encrypted = cipherStrategy.encrypt(mapper.writeValueAsBytes(dataset), secret.sha256())

    courses.save(
      CourseDocument(
        id = documentId,
        siteId = siteId,
        courseId = courseId,
        name = normalizedName,
        timestamp = timestamp,
        requiresPassphrase = requiresPassphrase,
        payload = encrypted,
      ),
    )

    return Snapshot(
      name = normalizedName,
      timestamp = timestamp,
      requiresPassphrase = requiresPassphrase,
    )
  }

  /**
   * Loads and decrypts a previously persisted snapshot identified by [name] for [courseId].
   *
   * Resolves the decryption key strictly from how the snapshot was originally encrypted
   * ([CourseDocument.requiresPassphrase]): if it was encrypted with a passphrase, [passphrase]
   * must be provided; otherwise [remoteSecret] is used.
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @param courseId Moodle course identifier.
   * @param name snapshot name to load.
   * @param remoteSecret optional remote secret stored in the active user session.
   * @param passphrase optional user-supplied passphrase from the request.
   * @return decrypted [CourseDataset] snapshot.
   * @throws ResponseStatusException with `404 Not Found` if the snapshot does not exist or cannot be decrypted,
   * or `400 Bad Request` if the required secret for that specific snapshot is missing.
   */
  fun loadSnapshot(
    uid: String,
    siteUrl: String,
    courseId: Int,
    name: String,
    remoteSecret: String?,
    passphrase: String?,
  ): CourseDataset {
    val siteId = computeSiteId(uid, siteUrl)
    val documentId = computeSnapshotId(siteId, courseId, name.trim())
    val document =
      courses.findById(documentId) ?: throw ResponseStatusException(
        HttpStatus.NOT_FOUND,
        "Snapshot not found",
      )

    val secret =
      if (document.requiresPassphrase) {
        passphrase?.takeIf { it.isNotBlank() } ?: throw ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "A passphrase is required to decrypt this snapshot",
        )
      } else {
        remoteSecret ?: throw ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Remote secret is unavailable for this snapshot",
        )
      }

    return runCatching {
      document.payload?.let { encrypted ->
        mapper.readValue<CourseDataset>(cipherStrategy.decrypt(encrypted, secret.sha256()))
      }
    }.getOrNull() ?: throw ResponseStatusException(HttpStatus.NOT_FOUND, "Snapshot could not be decrypted")
  }

  /**
   * Renames an existing snapshot identified by [oldName] to [newName] while preserving its
   * encrypted payload, passphrase flag, and original timestamp.
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @param courseId Moodle course identifier.
   * @param oldName current snapshot name.
   * @param newName desired new snapshot name.
   * @return updated [Snapshot] metadata with the new name and original timestamp.
   * @throws ResponseStatusException with `400 Bad Request` if [newName] is blank,
   * `404 Not Found` if the source snapshot does not exist, or `409 Conflict` if a snapshot
   * named [newName] already exists.
   */
  fun renameSnapshot(
    uid: String,
    siteUrl: String,
    courseId: Int,
    oldName: String,
    newName: String,
  ): Snapshot {
    val siteId = computeSiteId(uid, siteUrl)
    val normalizedOld = oldName.trim()
    val normalizedNew = newName.trim()

    if (normalizedNew.isEmpty()) {
      throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Snapshot name cannot be empty")
    }

    val oldId = computeSnapshotId(siteId, courseId, normalizedOld)
    val existing =
      courses.findById(oldId) ?: throw ResponseStatusException(
        HttpStatus.NOT_FOUND,
        "Snapshot not found",
      )

    if (normalizedOld == normalizedNew) {
      return Snapshot(
        name = existing.name,
        timestamp = existing.timestamp,
        requiresPassphrase = existing.requiresPassphrase,
      )
    }

    val newId = computeSnapshotId(siteId, courseId, normalizedNew)
    if (courses.findById(newId) != null) {
      throw ResponseStatusException(HttpStatus.CONFLICT, "A snapshot with that name already exists")
    }

    courses.save(
      CourseDocument(
        id = newId,
        siteId = existing.siteId,
        courseId = existing.courseId,
        name = normalizedNew,
        timestamp = existing.timestamp,
        requiresPassphrase = existing.requiresPassphrase,
        payload = existing.payload,
      ),
    )
    courses.deleteById(oldId)

    return Snapshot(
      name = normalizedNew,
      timestamp = existing.timestamp,
      requiresPassphrase = existing.requiresPassphrase,
    )
  }

  /**
   * Deletes a previously persisted snapshot identified by [name] for [courseId].
   *
   * @param uid canonical SHA-256 user identifier.
   * @param siteUrl base URL of the active Moodle site.
   * @param courseId Moodle course identifier.
   * @param name snapshot name to delete.
   */
  fun deleteSnapshot(
    uid: String,
    siteUrl: String,
    courseId: Int,
    name: String,
  ) {
    val siteId = computeSiteId(uid, siteUrl)
    val documentId = computeSnapshotId(siteId, courseId, name.trim())
    courses.deleteById(documentId)
  }
}
