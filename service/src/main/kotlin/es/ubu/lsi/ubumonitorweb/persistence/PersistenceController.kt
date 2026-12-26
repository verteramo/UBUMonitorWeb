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
 * @property sites storage-agnostic repository for [SiteDocument] records.
 * @property courses storage-agnostic repository for [CourseDocument] records.
 */
@Profile("dev")
@RestController
@RequestMapping("/persistence")
class PersistenceController(
  private val users: DocumentRepository<UserDocument>,
  private val sites: DocumentRepository<SiteDocument>,
  private val courses: DocumentRepository<CourseDocument>,
) {
  /**
   * Returns all documents across `users`, `sites`, and `courses` repositories.
   *
   * @param full when `true`, returns raw Base64 binary fields instead of summarized previews.
   * @param sizes when `true`, appends binary payload sizes and Base64 character lengths.
   */
  @GetMapping
  fun dumpAll(
    @RequestParam(defaultValue = "false") full: Boolean,
    @RequestParam(defaultValue = "false") sizes: Boolean,
  ): Map<String, Any> {
    val allSites = sites.findAll()
    val allCourses = courses.findAll()

    val result =
      mutableMapOf<String, Any>(
        "users" to users.findAll(),
        "sites" to if (full) allSites else allSites.map { it.toSummary() },
        "courses" to if (full) allCourses else allCourses.map { it.toSummary() },
      )

    if (sizes) {
      result["sizes"] =
        mapOf(
          "sites" to
            allSites.map {
              mapOf(
                "id" to it.id,
                "vaultBytes" to (it.vault?.size ?: 0),
                "base64CharsEquivalent" to (it.vault?.let { b -> ((b.size + 2) / 3) * 4 } ?: 0),
              )
            },
          "courses" to
            allCourses.map {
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

  private fun SiteDocument.toSummary(): Map<String, Any?> =
    mapOf(
      "id" to id,
      "userId" to userId,
      "vault" to vault.summarize(),
    )

  private fun CourseDocument.toSummary(): Map<String, Any?> =
    mapOf(
      "id" to id,
      "siteId" to siteId,
      "courseId" to courseId,
      "name" to name,
      "timestamp" to timestamp,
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
