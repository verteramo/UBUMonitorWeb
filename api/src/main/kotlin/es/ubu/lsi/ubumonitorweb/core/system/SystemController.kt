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
 * REST controller for managing system-level operations and application settings.
 *
 * @param settingsService domain service for managing persisted settings.
 *
 * @see SettingsService
 */
@RestController
@RequestMapping("/api/system")
class SystemController(
  private val settingsService: SettingsService,
) {
  /**
   * Retrieves current application settings.
   *
   * @return map of persisted setting entries.
   */
  @GetMapping("/settings")
  fun getSettings(): Map<String, Any> = settingsService.getSettings()

  /**
   * Updates and persists application settings.
   *
   * @param settings key-value map of setting entries from JSON request body.
   */
  @PutMapping("/settings")
  fun putSettings(
    @RequestBody settings: Map<String, Any>,
  ) = settingsService.saveSettings(settings)
}
