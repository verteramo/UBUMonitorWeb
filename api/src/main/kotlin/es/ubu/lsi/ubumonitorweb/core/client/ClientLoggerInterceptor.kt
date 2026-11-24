/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.context.annotation.Profile
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpRequest
import org.springframework.http.client.BufferingClientHttpRequestFactory
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import org.springframework.stereotype.Component

/**
 * Interceptor for logging HTTP messages at debug level when the `dev` profile is active.
 *
 * Requires a [BufferingClientHttpRequestFactory] to avoid exhausting the response input stream.
 *
 * @see ClientConfiguration
 */
@Profile("dev")
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
class ClientLoggerInterceptor : ClientHttpRequestInterceptor {
  private val logger = KotlinLogging.logger {}

  /**
   * HTTP headers formatted as standard `Name: value` lines.
   */
  private val HttpHeaders.formatted: String
    get() = headerSet().joinToString("\n") { "${it.key}: ${it.value.joinToString(", ")}" }

  /**
   * Logs HTTP messages at debug level.
   *
   * @param request outgoing HTTP request.
   * @param requestBody request body bytes.
   * @param requestExecution execution chain to proceed with the request.
   * @return HTTP response from the server.
   */
  override fun intercept(
    request: HttpRequest,
    requestBody: ByteArray,
    requestExecution: ClientHttpRequestExecution,
  ): ClientHttpResponse {
    logger.debug {
      """
      |
      |>>> ${request.method} ${request.uri}
      |${request.headers.formatted}
      |
      |${requestBody.decodeToString()}
      """.trimMargin()
    }

    val response = requestExecution.execute(request, requestBody)

    logger.debug {
      """
      |
      |<<< ${response.statusCode} ${response.statusText}
      |${response.headers.formatted}
      |
      |${response.body.readAllBytes().decodeToString()}
      """.trimMargin()
    }

    return response
  }
}
