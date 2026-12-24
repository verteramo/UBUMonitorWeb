/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.storage

import es.ubu.lsi.ubumonitorweb.domain.User
import es.ubu.lsi.ubumonitorweb.feature.auth.UserService
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for managing persistent key-value storage at both application
 * (public/global) and authenticated user (private) scopes.
 *
 * @param settingsService service for persisting global application settings in YAML.
 * @param userService service for persisting per-user storage entries in the database.
 *
 * @see SettingsService
 * @see UserService
 * @see User
 */
@RestController
@RequestMapping("/storage")
class StorageController(
  private val settingsService: SettingsService,
  private val userService: UserService,
) {
  /**
   * Retrieves public global application storage entries.
   *
   * @return map of persisted global storage entries.
   */
  @GetMapping("/public")
  fun getPublic(): Map<String, Any> = settingsService.readSettings()

  /**
   * Updates and persists public global application storage entries.
   *
   * @param storage key-value map of global storage entries from JSON request body.
   */
  @PutMapping("/public")
  fun setPublic(
    @RequestBody storage: Map<String, Any>,
  ) = settingsService.saveSettings(storage)

  /**
   * Retrieves private persistent key-value storage of the currently authenticated user.
   *
   * @param user authenticated user resolved from active security context.
   * @return key-value map of user storage entries.
   */
  @GetMapping("/private")
  fun getPrivate(
    @AuthenticationPrincipal user: User,
  ): Map<String, Any> = userService.getStorage(user)

  /**
   * Updates and persists private key-value storage of the currently authenticated user.
   *
   * @param user authenticated user resolved from active security context.
   * @param storage key-value map of user storage entries from JSON request body.
   */
  @PutMapping("/private")
  fun setPrivate(
    @AuthenticationPrincipal user: User,
    @RequestBody storage: Map<String, Any>,
  ) = userService.setStorage(user, storage)
}
