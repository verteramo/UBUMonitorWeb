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
import org.springframework.web.bind.annotation.RestController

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
   */
  @GetMapping
  fun dumpAll(): Map<String, List<Any>> =
    mapOf(
      "users" to users.findAll(),
      "sites" to sites.findAll(),
      "courses" to courses.findAll(),
    )

  /**
   * Returns all persisted [UserDocument] records.
   */
  @GetMapping("/users")
  fun getUsers(): List<UserDocument> = users.findAll()

  /**
   * Returns all persisted [SiteDocument] records.
   */
  @GetMapping("/sites")
  fun getSites(): List<SiteDocument> = sites.findAll()

  /**
   * Returns all persisted [CourseDocument] records.
   */
  @GetMapping("/courses")
  fun getCourses(): List<CourseDocument> = courses.findAll()

  /**
   * Reports binary payload sizes and their equivalent Base64 character lengths
   * for `sites.vault` and `courses.payload`.
   */
  @GetMapping("/sizes")
  fun getSizes(): Map<String, Any> =
    mapOf(
      "sites" to
        sites.findAll().map {
          mapOf(
            "id" to it.id,
            "vaultBytes" to (it.vault?.size ?: 0),
            "base64CharsEquivalent" to (it.vault?.let { b -> ((b.size + 2) / 3) * 4 } ?: 0),
          )
        },
      "courses" to
        courses.findAll().map {
          mapOf(
            "id" to it.id,
            "name" to it.name,
            "payloadBytes" to (it.payload?.size ?: 0),
            "base64CharsEquivalent" to (it.payload?.let { b -> ((b.size + 2) / 3) * 4 } ?: 0),
          )
        },
    )
}
