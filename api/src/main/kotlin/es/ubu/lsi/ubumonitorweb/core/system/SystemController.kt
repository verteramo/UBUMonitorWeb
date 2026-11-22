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
 * REST controller for managing system-level operations and persistent storage.
 *
 * @param storageService service for reading and writing system storage entries.
 *
 * @see StorageService
 */
@RestController
@RequestMapping("/api/system")
class SystemController(
  private val storageService: StorageService,
) {
  /**
   * Retrieves current global system key-value storage.
   *
   * @return map of system storage entries.
   */
  @GetMapping("/storage")
  fun getStorage(): Map<String, Any> = storageService.read()

  /**
   * Updates and persists global system key-value storage.
   *
   * @param storage key-value map of system storage entries from JSON request body.
   */
  @PutMapping("/storage")
  fun putStorage(
    @RequestBody storage: Map<String, Any>,
  ) = storageService.write(storage)
}
