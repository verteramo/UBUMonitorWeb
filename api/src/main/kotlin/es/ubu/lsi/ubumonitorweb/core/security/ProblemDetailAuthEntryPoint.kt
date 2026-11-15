/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.security

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.security.core.AuthenticationException
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.stereotype.Component
import tools.jackson.databind.ObjectMapper
import java.net.URI

/**
 * Authentication entry point for intercepting security failures and rendering structured
 * [RFC 9457](https://www.rfc-editor.org/info/rfc9457/) [ProblemDetail] responses.
 *
 * @param jsonMapper Jackson object mapper used to serialize the [ProblemDetail] response body.
 *
 * @see AuthenticationEntryPoint
 * @see ProblemDetail
 * @see SecurityConfiguration
 */
@Component
class ProblemDetailAuthEntryPoint(
  private val jsonMapper: ObjectMapper,
) : AuthenticationEntryPoint {
  /**
   * Writes an HTTP `401 Unauthorized` [ProblemDetail] payload to the [response].
   *
   * @param request incoming HTTP servlet request.
   * @param response HTTP servlet response.
   * @param authException authentication exception that triggered the entry point.
   */
  override fun commence(
    request: HttpServletRequest,
    response: HttpServletResponse,
    authException: AuthenticationException,
  ) {
    HttpStatus.UNAUTHORIZED.let { status ->
      response.status = status.value()
      response.contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE

      val problemDetail =
        ProblemDetail.forStatusAndDetail(status, authException.message).apply {
          title = status.reasonPhrase
          instance = URI.create(request.requestURI)
        }

      jsonMapper.writeValue(response.writer, problemDetail)
    }
  }
}
