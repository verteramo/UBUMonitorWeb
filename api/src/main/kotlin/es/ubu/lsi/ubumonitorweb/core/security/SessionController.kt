/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import es.ubu.lsi.ubumonitorweb.domain.User
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for managing authenticated user session state and persistent storage.
 *
 * @param userService service for persisting user records and storage entries.
 *
 * @see UserService
 * @see User
 */
@RestController
@RequestMapping("/api/session")
class SessionController(
  private val userService: UserService,
) {
  /**
   * Retrieves persistent key-value storage of currently authenticated user.
   *
   * @param user authenticated user resolved from active security context.
   * @return key-value map of user storage entries.
   */
  @GetMapping("/storage")
  fun getStorage(
    @AuthenticationPrincipal user: User,
  ): Map<String, Any> = userService.getStorage(user)

  /**
   * Updates and persists key-value storage of currently authenticated user.
   *
   * @param user authenticated user resolved from active security context.
   * @param storage key-value map of user storage entries from JSON request body.
   */
  @PutMapping("/storage")
  fun setStorage(
    @AuthenticationPrincipal user: User,
    @RequestBody storage: Map<String, Any>,
  ) = userService.setStorage(user, storage)
}
