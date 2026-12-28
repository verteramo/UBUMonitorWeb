/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.course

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
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException

/**
 * REST controller exposing named, encrypted course dataset snapshot operations.
 *
 * @property snapshotService service managing encrypted course dataset snapshots.
 *
 * @see SnapshotService
 * @see CourseController
 */
@RestController
@RequestMapping("/courses/{id}/snapshots")
class SnapshotController(
  private val snapshotService: SnapshotService,
) {
  /**
   * Persists the currently cached dataset for course [id] as an encrypted snapshot named [name].
   *
   * @param id Moodle course identifier.
   * @param name user-defined snapshot name.
   * @param passphrase optional user-supplied passphrase used when remote secret storage is unavailable.
   * @param user authenticated domain user injected by Spring Security.
   * @param authentication active Spring Security authentication carrying the session [Keyring].
   * @return created [Snapshot] metadata with its Unix epoch timestamp in seconds and passphrase flag.
   * @throws ResponseStatusException with [HttpStatus.BAD_REQUEST] if neither a remote secret nor a non-blank [passphrase] is available.
   */
  @PostMapping("/{name}")
  @ResponseStatus(HttpStatus.CREATED)
  fun saveSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @RequestParam(required = false) passphrase: String?,
    @AuthenticationPrincipal user: User,
    authentication: Authentication,
  ): Snapshot {
    val remoteSecret = (authentication.credentials as? Keyring)?.secret
    val cleanPassphrase = passphrase?.takeIf { it.isNotBlank() }

    val (secret, requiresPassphrase) =
      when {
        remoteSecret != null -> {
          remoteSecret to false
        }

        cleanPassphrase != null -> {
          cleanPassphrase to true
        }

        else -> {
          throw ResponseStatusException(
            HttpStatus.BAD_REQUEST,
            "A passphrase is required when remote secret storage is unavailable",
          )
        }
      }

    return snapshotService.saveSnapshot(user.uid, user.siteUrl, id, name, secret, requiresPassphrase)
  }

  /**
   * Loads and decrypts a previously persisted snapshot named [name] for course [id].
   *
   * @param id Moodle course identifier.
   * @param name snapshot name to load.
   * @param passphrase optional user-supplied passphrase required only if the snapshot was encrypted with one.
   * @param user authenticated domain user injected by Spring Security.
   * @param authentication active Spring Security authentication carrying the session [Keyring].
   * @return decrypted [CourseDataset] snapshot.
   * @throws ResponseStatusException with [HttpStatus.BAD_REQUEST] if the snapshot requires a passphrase
   *   and none was provided, or if it requires a remote secret that is unavailable.
   */
  @GetMapping("/{name}")
  fun loadSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @RequestParam(required = false) passphrase: String?,
    @AuthenticationPrincipal user: User,
    authentication: Authentication,
  ): CourseDataset {
    val remoteSecret = (authentication.credentials as? Keyring)?.secret
    return snapshotService.loadSnapshot(user.uid, user.siteUrl, id, name, remoteSecret, passphrase)
  }

  /**
   * Renames a previously persisted snapshot named [name] for course [id] to [newName].
   *
   * @param id Moodle course identifier.
   * @param name current snapshot name.
   * @param newName desired new snapshot name.
   * @param user authenticated domain user injected by Spring Security.
   * @return updated [Snapshot] metadata preserving the original timestamp and passphrase flag.
   */
  @PatchMapping("/{name}")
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
  @DeleteMapping("/{name}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  fun deleteSnapshot(
    @PathVariable id: Int,
    @PathVariable name: String,
    @AuthenticationPrincipal user: User,
  ) {
    snapshotService.deleteSnapshot(user.uid, user.siteUrl, id, name)
  }
}
