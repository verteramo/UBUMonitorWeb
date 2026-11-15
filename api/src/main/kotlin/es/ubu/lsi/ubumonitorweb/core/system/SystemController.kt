/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * REST controller for managing system-level operations and settings.
 *
 * @param preferencesService service for reading and writing system preferences.
 *
 * @see PreferencesService
 */
@RestController
@RequestMapping("/api/system")
class SystemController(
  private val preferencesService: PreferencesService,
) {
  /**
   * Retrieves the current global system preferences.
   *
   * @return map of system preferences.
   */
  @GetMapping("/preferences")
  fun getPreferences(): Map<String, Any> = preferencesService.read()

  /**
   * Updates and persists global system preferences.
   *
   * @param preferences key-value map of system preferences from the JSON request body.
   */
  @PutMapping("/preferences")
  fun putPreferences(
    @RequestBody preferences: Map<String, Any>,
  ) = preferencesService.write(preferences)
}
