/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.client.web

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.service.annotation.GetExchange

/**
 * HTTP client for consuming the Moodle activity log report endpoint.
 *
 * @see ClientProfile
 */
@ClientProfile("private-report-client")
interface ReportClient {
  /**
   * Retrieves raw CSV log entries from the Moodle endpoint.
   *
   * Known values for [origin]: `cli`, `restore`, `web`, `ws`.
   *
   * @param id course identifier.
   * @param date optional Unix timestamp filter.
   * @param origin optional origin source filter.
   * @return response entity containing the raw CSV log entry payload.
   */
  @GetExchange
  fun getLogEntries(
    @RequestParam id: Int,
    @RequestParam date: Long? = null,
    @RequestParam origin: String? = null,
  ): ResponseEntity<String>
}
