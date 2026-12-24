/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

import es.ubu.lsi.ubumonitorweb.domain.Course
import es.ubu.lsi.ubumonitorweb.domain.CourseDataset
import es.ubu.lsi.ubumonitorweb.domain.Keyring
import es.ubu.lsi.ubumonitorweb.domain.Snapshot
import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.http.HttpStatus
import org.springframework.security.core.Authentication
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller exposing Moodle course listings, aggregated course datasets,
 * named dataset snapshots, and cache eviction actions.
 *
 * @property courseService service providing course listings, aggregated course datasets, and cache eviction.
 * @property snapshotService service managing encrypted course dataset snapshots.
 *
 * @see CourseService
 * @see SnapshotService
 */
@RestController
@RequestMapping("/courses")
class CourseController(
  private val courseService: CourseService,
  private val snapshotService: SnapshotService,
) {
  /**
   * Retrieves all Moodle courses in which the authenticated user is enrolled,
   * enriched with their persisted snapshot metadata.
   *
   * @param user authenticated domain user injected by Spring Security.
   * @return list of enrolled [Course] items.
   */
  @GetMapping
  fun getCourses(
    @AuthenticationPrincipal user: User,
  ): List<Course> = courseService.getCourses(user.uid, user.id, user.siteUrl)

  /**
   * Evicts all cached courses and course datasets for the authenticated user.
   *
   * @param user authenticated domain user injected by Spring Security.
   */
  @DeleteMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun evictCourses(
    @AuthenticationPrincipal user: User,
  ) {
    courseService.evictCourses(user.uid)
  }

  /**
   * Retrieves the aggregated dataset (participants, sections, and activity log records) for [id].
   *
   * @param id Moodle course identifier.
   * @param user authenticated domain user injected by Spring Security.
   * @return aggregated [CourseDataset] snapshot.
   */
  @GetMapping("/{id}")
  fun getCourse(
    @PathVariable id: Int,
    @AuthenticationPrincipal user: User,
  ): CourseDataset = courseService.getCourse(user.uid, id, user.timezone)

  /**
   * Evicts all cached datasets belonging to [id] for the authenticated user.
   *
   * @param user authenticated domain user injected by Spring Security.
   * @param id Moodle course identifier.
   */
  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun evictCourse(
    @AuthenticationPrincipal user: User,
    @PathVariable id: Int,
  ) {
    courseService.evictCourse(user.uid, id)
  }

  /**
   * Persists the currently cached dataset for course [id] as an encrypted snapshot named [name].
   *
   * @param id Moodle course identifier.
   * @param name user-defined snapshot name.
   * @param user authenticated domain user injected by Spring Security.
   * @param authentication active Spring Security authentication carrying the session [Keyring].
   * @return created [Snapshot] metadata with its Unix epoch timestamp in seconds.
   */
  @PostMapping("/{id}/snapshots/{name}")
  @ResponseStatus(HttpStatus.CREATED)
  fun saveSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @AuthenticationPrincipal user: User,
    authentication: Authentication,
  ): Snapshot {
    val token = (authentication.credentials as Keyring).token
    return snapshotService.saveSnapshot(user.uid, user.siteUrl, id, name, token)
  }

  /**
   * Loads and decrypts a previously persisted snapshot named [name] for course [id].
   *
   * @param id Moodle course identifier.
   * @param name snapshot name to load.
   * @param user authenticated domain user injected by Spring Security.
   * @param authentication active Spring Security authentication carrying the session [Keyring].
   * @return decrypted [CourseDataset] snapshot.
   */
  @GetMapping("/{id}/snapshots/{name}")
  fun loadSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @AuthenticationPrincipal user: User,
    authentication: Authentication,
  ): CourseDataset {
    val token = (authentication.credentials as Keyring).token
    return snapshotService.loadSnapshot(user.uid, user.siteUrl, id, name, token)
  }

  /**
   * Renames a previously persisted snapshot named [name] for course [id] to [newName].
   *
   * @param id Moodle course identifier.
   * @param name current snapshot name.
   * @param newName desired new snapshot name.
   * @param user authenticated domain user injected by Spring Security.
   * @return updated [Snapshot] metadata preserving the original timestamp.
   */
  @PatchMapping("/{id}/snapshots/{name}")
  fun renameSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @RequestParam newName: String,
    @AuthenticationPrincipal user: User,
  ): Snapshot = snapshotService.renameSnapshot(user.uid, user.siteUrl, id, name, newName)

  /**
   * Deletes a previously persisted snapshot named [name] for course [id].
   *
   * @param id Moodle course identifier.
   * @param name snapshot name to delete.
   * @param user authenticated domain user injected by Spring Security.
   */
  @DeleteMapping("/{id}/snapshots/{name}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun deleteSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @AuthenticationPrincipal user: User,
  ) {
    snapshotService.deleteSnapshot(user.uid, user.siteUrl, id, name)
  }

  /**
   * Updates the favourite status of the specified course for the authenticated user.
   *
   * @param courseId Moodle course identifier.
   * @param favourite target favourite state (`true` to mark as favourite, `false` to remove).
   * @param user authenticated domain user injected by Spring Security.
   */
  @PutMapping("/{courseId}/favourite")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun setFavourite(
    @PathVariable courseId: Int,
    @RequestParam favourite: Boolean,
    @AuthenticationPrincipal user: User,
  ) {
    courseService.setFavourite(user.uid, courseId, favourite)
  }
}
