/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.interceptor

import es.ubu.lsi.ubumonitorweb.core.client.ClientProperties
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.hasMoodleKeyword
import es.ubu.lsi.ubumonitorweb.core.text.ScrapingExtensions.select
import org.springframework.aot.hint.MemberCategory
import org.springframework.aot.hint.annotation.RegisterReflection
import org.springframework.core.annotation.Order
import org.springframework.http.HttpRequest
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import org.springframework.stereotype.Component
import org.springframework.web.ErrorResponseException
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.json.JsonMapper
import tools.jackson.dataformat.xml.XmlMapper
import tools.jackson.module.kotlin.treeToValue

/**
 * Inspects HTTP responses for Moodle HTML scraping errors or JSON/XML web service error payloads
 * and throws an [ErrorResponseException] mapped via [ClientProperties.errors].
 *
 * @param properties HTTP client configuration properties providing error mappings.
 * @param xmlMapper mapper for deserializing XML error responses.
 * @param jsonMapper mapper for deserializing JSON error responses.
 */
@Component
@Order(0)
@RegisterReflection(
  classes = [MoodleError::class],
  memberCategories = [MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS],
)
class MoodleErrorInterceptor(
  private val properties: ClientProperties,
  private val xmlMapper: XmlMapper,
  private val jsonMapper: JsonMapper,
) : ClientHttpRequestInterceptor {
  private val MediaType?.mapper: ObjectMapper?
    get() =
      this?.let {
        when {
          isCompatibleWith(MediaType.APPLICATION_XML) -> xmlMapper
          isCompatibleWith(MediaType.APPLICATION_JSON) || isCompatibleWith(MediaType.TEXT_PLAIN) -> jsonMapper
          else -> null
        }
      }

  /**
   * Executes [request] and throws an [ErrorResponseException] if Moodle reports a mapped scraping
   * or web service error.
   *
   * @param request outgoing HTTP request.
   * @param requestBody request payload bytes.
   * @param requestExecution execution chain to proceed with the HTTP call.
   * @return buffered HTTP response from Moodle.
   * @throws ErrorResponseException if the response contains a mapped Moodle error.
   */
  override fun intercept(
    request: HttpRequest,
    requestBody: ByteArray,
    requestExecution: ClientHttpRequestExecution,
  ): ClientHttpResponse =
    requestExecution.execute(request, requestBody).apply {
      when {
        MediaType.TEXT_HTML.isCompatibleWith(headers.contentType) -> {
        /*
         * Scraping error handling:
         * 1. Verify the response is a 4xx Moodle HTML page.
         * 2. Resolve the HTTP status code from the response.
         * 3. Look up a configured scraping error mapping for that status.
         * 4. Extract the error detail via CSS selector and throw an ErrorResponseException.
         */
          takeIf { body.hasMoodleKeyword && statusCode.is4xxClientError }
            ?.let { HttpStatus.resolve(statusCode.value()) }
            ?.let { properties.errors.scraping[it] }
            ?.let { (status, detailSelector) ->
              throw ErrorResponseException(status).also {
                it.setDetail(body.select(detailSelector).text().trim())
              }
            }
        }

        else -> {
        /*
         * Web service error handling:
         * 1. Select a matching XML or JSON mapper for the response content type.
         * 2. Parse the response body into a syntax tree.
         * 3. Unwrap the first element if the root is an array (e.g., /lib/ajax/service.php).
         * 4. Ensure the resulting node is an object.
         * 5. Deserialize the node into a MoodleError.
         * 6. Verify that it represents a valid Moodle error.
         * 7. Throw an ErrorResponseException with the mapped HTTP status code (defaulting to 400).
         */
          headers.contentType.mapper?.let { mapper ->
            runCatching { mapper.readTree(body) }
              .getOrNull()
              ?.let { if (it.isArray) it.firstOrNull() else it }
              ?.takeIf { it.isObject }
              ?.let { runCatching { mapper.treeToValue<MoodleError>(it) }.getOrNull() }
              ?.takeIf { it.isValid }
              ?.let {
                throw ErrorResponseException(
                  properties.errors.service[it.status] ?: HttpStatus.BAD_REQUEST,
                ).apply { setDetail(it.detail) }
              }
          }
        }
      }
    }
}
