/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logs

import es.ubu.lsi.ubumonitorweb.core.client.ClientProfile
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.RequestParam

/**
 * HTTP client for consuming the Moodle activity log records endpoint.
 *
 * @see ClientProfile
 */
interface LogRecordClient {
  /**
   * Retrieves raw CSV log records from the Moodle endpoint.
   *
   * Known values for [origin]: `cli`, `restore`, `web`, `ws`.
   *
   * @param id course identifier.
   * @param date optional Unix timestamp filter.
   * @param origin optional origin source filter.
   * @return response entity containing the raw CSV log record payload.
   */
  @ClientProfile("log-record-client")
  fun getLogRecords(
    @RequestParam id: Int,
    @RequestParam date: Long? = null,
    @RequestParam origin: String? = null,
  ): ResponseEntity<String>
}
