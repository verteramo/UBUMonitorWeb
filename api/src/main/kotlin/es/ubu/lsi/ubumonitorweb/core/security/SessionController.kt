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
 * REST controller for managing the authenticated user's session state and data.
 *
 * @param userService service for persisting user records and preferences.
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
   * Retrieves the preferences of the currently authenticated user.
   *
   * @param user authenticated user resolved from the active security context.
   * @return key-value map of user preferences.
   */
  @GetMapping("/preferences")
  fun getPreferences(
    @AuthenticationPrincipal user: User,
  ): Map<String, Any> = userService.getPreferences(user)

  /**
   * Updates and persists the preferences of the currently authenticated user.
   *
   * @param user authenticated user resolved from the active security context.
   * @param preferences key-value map of user preferences from the JSON request body.
   */
  @PutMapping("/preferences")
  fun setPreferences(
    @AuthenticationPrincipal user: User,
    @RequestBody preferences: Map<String, Any>,
  ) = userService.setPreferences(user, preferences)
}
