/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.webservice

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import es.ubu.lsi.ubumonitorweb.moodle.dto.MoodleFilesResponse
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.PostExchange

/**
 * HTTP client for browsing Moodle file areas and resolving user private file metadata.
 */
@ClientProfile("bootstrap-client")
interface CoreFilesClient {
  /**
   * Lists files and directories within the specified Moodle file area.
   *
   * When [contextid] is `-1`, Moodle resolves the target context from [contextlevel] and [instanceid].
   *
   * @param wstoken Moodle web service token.
   * @param instanceid instance identifier for the context (e.g., Moodle user ID when [contextlevel] is `"user"`).
   * @param contextid Moodle context identifier, or `-1` to resolve automatically.
   * @param itemid item identifier within the file area (`0` for user private files).
   * @param contextlevel context level name (defaults to `"user"`).
   * @param component Moodle component name (defaults to `"user"`).
   * @param filearea file area name (defaults to `"private"`).
   * @param filepath directory path within the file area (defaults to `"/"`).
   * @param filename specific file name to filter, or empty to list all entries.
   * @return response containing parent context breadcrumbs and matching file entries.
   */
  @PostExchange
  fun getFiles(
    @RequestParam wstoken: String,
    @RequestParam instanceid: Int,
    @RequestParam contextid: Int = -1,
    @RequestParam itemid: Int = 0,
    @RequestParam contextlevel: String = "user",
    @RequestParam component: String = "user",
    @RequestParam filearea: String = "private",
    @RequestParam filepath: String = "/",
    @RequestParam filename: String = "",
  ): MoodleFilesResponse
}
