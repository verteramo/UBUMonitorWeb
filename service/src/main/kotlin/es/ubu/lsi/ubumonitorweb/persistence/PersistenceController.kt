/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.persistence

import es.ubu.lsi.ubumonitorweb.core.persistence.DocumentRepository
import org.springframework.context.annotation.Profile
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.util.Base64

/**
 * Development-only controller for inspecting persisted repositories as JSON.
 *
 * @property users storage-agnostic repository for [UserDocument] records.
 * @property vaults storage-agnostic repository for [VaultDocument] records.
 * @property snapshots storage-agnostic repository for [SnapshotDocument] records.
 */
@Profile("dev")
@RestController
@RequestMapping("/persistence")
class PersistenceController(
  private val users: DocumentRepository<UserDocument>,
  private val vaults: DocumentRepository<VaultDocument>,
  private val snapshots: DocumentRepository<SnapshotDocument>,
) {
  /**
   * Returns all documents across `users`, `vaults`, and `snapshots` repositories.
   *
   * @param full when `true`, returns raw Base64 binary fields instead of summarized previews.
   * @param sizes when `true`, appends binary payload sizes and Base64 character lengths.
   */
  @GetMapping
  fun dumpAll(
    @RequestParam(defaultValue = "false") full: Boolean,
    @RequestParam(defaultValue = "false") sizes: Boolean,
  ): Map<String, Any> {
    val allVaults = vaults.findAll()
    val allSnapshots = snapshots.findAll()

    val result =
      mutableMapOf<String, Any>(
        "users" to users.findAll(),
        "vaults" to if (full) allVaults else allVaults.map { it.toSummary() },
        "snapshots" to if (full) allSnapshots else allSnapshots.map { it.toSummary() },
      )

    if (sizes) {
      result["sizes"] =
        mapOf(
          "vaults" to
            allVaults.map {
              mapOf(
                "id" to it.id,
                "payloadBytes" to (it.payload?.size ?: 0),
                "base64CharsEquivalent" to (it.payload?.let { b -> ((b.size + 2) / 3) * 4 } ?: 0),
              )
            },
          "snapshots" to
            allSnapshots.map {
              mapOf(
                "id" to it.id,
                "name" to it.name,
                "payloadBytes" to (it.payload?.size ?: 0),
                "base64CharsEquivalent" to (it.payload?.let { b -> ((b.size + 2) / 3) * 4 } ?: 0),
              )
            },
        )
    }

    return result
  }

  private fun VaultDocument.toSummary(): Map<String, Any?> =
    mapOf(
      "id" to id,
      "userId" to userId,
      "payload" to payload.summarize(),
    )

  private fun SnapshotDocument.toSummary(): Map<String, Any?> =
    mapOf(
      "id" to id,
      "siteId" to siteId,
      "courseId" to courseId,
      "name" to name,
      "timestamp" to timestamp,
      "requiresPassphrase" to requiresPassphrase,
      "payload" to payload.summarize(),
    )

  private fun ByteArray?.summarize(): String? {
    if (this == null) return null
    val base64 = Base64.getEncoder().encodeToString(this)
    return if (base64.length <= 24) {
      base64
    } else {
      "${base64.take(12)}...${base64.takeLast(8)} ($size bytes)"
    }
  }
}
