/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client

import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.hasMoodleKeyword
import es.ubu.lsi.ubumonitorweb.core.system.ScrapingExtensions.select
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.annotation.RegisterReflection
import org.springframework.core.annotation.Order
import org.springframework.http.HttpRequest
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.client.BufferingClientHttpRequestFactory
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import org.springframework.stereotype.Component
import tools.jackson.databind.ObjectMapper
import tools.jackson.dataformat.xml.XmlMapper
import tools.jackson.module.kotlin.treeToValue

/**
 * Interceptor for inspecting HTTP responses and throwing a [ClientException] when a Moodle error is detected.
 *
 * Handles both HTML scraping error pages (extracting details via CSS selectors) and structured
 * JSON/XML web service error payloads. Requires a [BufferingClientHttpRequestFactory] to avoid
 * exhausting the response input stream.
 *
 * @param properties configuration properties for HTTP clients.
 * @param xmlMapper object mapper for XML payloads.
 * @param jsonMapper object mapper for JSON payloads.
 *
 * @see ClientError
 * @see ClientException
 * @see ClientConfiguration
 */
@Component
@Order(0)
@RegisterReflection(
  classes = [ClientError::class],
  memberCategories = [MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS],
)
class MoodleExceptionInterceptor(
  private val properties: ClientProperties,
  private val xmlMapper: XmlMapper,
  private val jsonMapper: ObjectMapper,
) : ClientHttpRequestInterceptor {
  /**
   * Object mapper matching the media type, or `null` if unsupported.
   */
  private val MediaType.mapper: ObjectMapper?
    get() =
      when {
        MediaType.APPLICATION_XML.includes(this) -> xmlMapper
        MediaType.APPLICATION_JSON.includes(this) -> jsonMapper
        else -> null
      }

  /**
   * Executes the HTTP request and inspects the response for Moodle errors.
   *
   * @param request outgoing HTTP request.
   * @param requestBody request body bytes.
   * @param requestExecution execution chain to proceed with the request.
   * @return HTTP response from the server.
   * @throws ClientException if the response contains a mapped Moodle error.
   */
  override fun intercept(
    request: HttpRequest,
    requestBody: ByteArray,
    requestExecution: ClientHttpRequestExecution,
  ): ClientHttpResponse =
    requestExecution.execute(request, requestBody).apply {
      when {
        MediaType.TEXT_HTML.includes(headers.contentType) -> {
          /*
           * Scraping error handling:
           * 1. Resolve the HTTP status code from the response.
           * 2. Look up a configured scraping error mapping for that status.
           * 3. Extract the error detail using the CSS selector and throw a ClientException.
           */
          takeIf { body.hasMoodleKeyword && statusCode.is4xxClientError }
            ?.let { HttpStatus.resolve(statusCode.value()) }
            ?.let { properties.scrapingErrorMappings[it] }
            ?.let { mapping ->
              body.select(mapping.detailSelector).text().trim().takeIf { it.isNotEmpty() }?.let { detail ->
                throw ClientException(mapping.status, detail)
              }
            }
        }

        MediaType.APPLICATION_XML.includes(headers.contentType) ||
          MediaType.APPLICATION_JSON.includes(headers.contentType) -> {
          /*
           * Web service error handling:
           * 1. Parse the response body into a syntax tree.
           * 2. Unwrap the first element if the root is an array (e.g., /lib/ajax/service.php).
           * 3. Ensure the resulting node is an object.
           * 4. Deserialize the node into a ClientError.
           * 5. Verify that it represents a valid Moodle error.
           * 6. Throw a ClientException with the mapped HTTP status code (defaulting to 500).
           */
          headers.contentType?.mapper?.let { mapper ->
            runCatching { mapper.readTree(body) }
              .getOrNull()
              ?.let { if (it.isArray) it.firstOrNull() else it }
              ?.takeIf { it.isObject }
              ?.let { runCatching { mapper.treeToValue<ClientError>(it) }.getOrNull() }
              ?.takeIf { it.isValid }
              ?.let { error ->
                throw ClientException(
                  properties.serviceErrorMappings[error.status] ?: HttpStatus.INTERNAL_SERVER_ERROR,
                  error.detail,
                )
              }
          }
        }
      }
    }
}
