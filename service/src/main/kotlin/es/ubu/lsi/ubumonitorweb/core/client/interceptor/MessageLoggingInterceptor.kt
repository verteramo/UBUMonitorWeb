/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.interceptor

import es.ubu.lsi.ubumonitorweb.core.logging.DataMasker
import io.github.oshai.kotlinlogging.KotlinLogging
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpRequest
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import org.springframework.stereotype.Component

/**
 * Interceptor for logging sanitized HTTP request and response messages at debug level.
 *
 * @param masker sanitizer used to redact URIs, headers, and cookies.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
class MessageLoggingInterceptor(
  private val masker: DataMasker,
) : ClientHttpRequestInterceptor {
  private val logger = KotlinLogging.logger {}

  /**
   * Formats a compact payload metadata placeholder from [headers] and an optional known [length].
   *
   * @param headers HTTP message headers providing `Content-Type` and `Content-Length`.
   * @param length explicit byte length when known (e.g., request body size), falling back to `Content-Length`.
   * @return formatted metadata tag, or `null` when neither content type nor positive length is present.
   */
  private fun payloadSummary(
    headers: HttpHeaders,
    length: Long = headers.contentLength,
  ): String? =
    buildList {
      headers.contentType?.let { add("Content-Type: $it") }
      length.takeIf { it > 0 }?.let { add("Length: $it B") }
    }.takeIf { it.isNotEmpty() }?.joinToString(prefix = "[", separator = "; ", postfix = "]")

  /**
   * Formats an HTTP request or response trace block with its start line, sanitized headers,
   * and optional payload metadata tag.
   *
   * @param startLine request line (`>>> METHOD URI`) or response status line (`<<< STATUS`).
   * @param headers newline-separated sanitized headers.
   * @param body payload metadata placeholder, or `null` if omitted.
   * @return formatted multi-line trace ready for logging.
   */
  private fun message(
    startLine: String,
    headers: String,
    body: String?,
  ): String =
    buildString {
      appendLine().appendLine(startLine).append(headers)

      if (!body.isNullOrEmpty()) {
        appendLine().appendLine().append(body)
      }
    }

  /**
   * Logs sanitized outgoing request and incoming response traces when debug logging is enabled.
   *
   * @param request outgoing HTTP request.
   * @param requestBody request payload bytes.
   * @param requestExecution execution chain to proceed with the HTTP call.
   * @return buffered HTTP response from the server.
   */
  override fun intercept(
    request: HttpRequest,
    requestBody: ByteArray,
    requestExecution: ClientHttpRequestExecution,
  ): ClientHttpResponse {
    logger.debug {
      message(
        startLine = ">>> ${request.method} ${masker.maskUri(request.uri) ?: request.uri}",
        headers = masker.maskHeaders(request.headers),
        body = payloadSummary(request.headers, requestBody.size.toLong()),
      )
    }

    return requestExecution.execute(request, requestBody).also { response ->
      logger.debug {
        message(
          startLine = "<<< ${response.statusCode}",
          headers = masker.maskHeaders(response.headers),
          body = payloadSummary(response.headers),
        )
      }
    }
  }
}
