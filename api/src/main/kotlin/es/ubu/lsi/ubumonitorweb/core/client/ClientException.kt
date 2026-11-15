/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import org.springframework.http.HttpStatus
import org.springframework.web.ErrorResponseException

/**
 * Exception for handling Moodle service errors.
 *
 * Moodle services often report errors with a `200 OK` HTTP status code. Interceptors use this
 * exception to rethrow and handle them properly.
 *
 * @param status HTTP status code.
 * @param detail detailed error message.
 *
 * @see ErrorResponseException
 * @see ClientError
 * @see ClientExceptionInterceptor
 */
class ClientException(
  status: HttpStatus,
  detail: String?,
) : ErrorResponseException(status) {
  init {
    detail?.let { setDetail(it) }
  }
}
