/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.client.interceptor

import es.ubu.lsi.ubumonitorweb.core.locale.I18nService
import es.ubu.lsi.ubumonitorweb.core.locale.Message
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.http.HttpRequest
import org.springframework.http.HttpStatus
import org.springframework.http.client.ClientHttpRequestExecution
import org.springframework.http.client.ClientHttpRequestInterceptor
import org.springframework.http.client.ClientHttpResponse
import org.springframework.stereotype.Component
import org.springframework.web.client.ResourceAccessException
import org.springframework.web.server.ResponseStatusException
import java.io.IOException
import java.net.ConnectException
import java.net.NoRouteToHostException
import java.net.SocketException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.net.http.HttpTimeoutException
import javax.net.ssl.SSLException

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class NetworkExceptionInterceptor(
  private val i18n: I18nService,
) : ClientHttpRequestInterceptor {
  override fun intercept(
    request: HttpRequest,
    body: ByteArray,
    execution: ClientHttpRequestExecution,
  ): ClientHttpResponse {
    try {
      return execution.execute(request, body)
    } catch (ex: ResourceAccessException) {
      throw toResponseStatusException(request, ex.mostSpecificCause, ex)
    } catch (ex: IOException) {
      throw toResponseStatusException(request, ex, ex)
    }
  }

  private fun toResponseStatusException(
    request: HttpRequest,
    cause: Throwable,
    original: Exception,
  ): ResponseStatusException {
    val host = request.uri.host ?: "upstream"

    val (status, message) =
      when (cause) {
        is SocketTimeoutException,
        is HttpTimeoutException,
        -> {
          // 504
          HttpStatus.GATEWAY_TIMEOUT to Message.ERROR_NETWORK_TIMEOUT
        }

        is UnknownHostException,
        is ConnectException,
        is NoRouteToHostException,
        is SocketException,
        -> {
          // 503
          HttpStatus.SERVICE_UNAVAILABLE to Message.ERROR_NETWORK_UNREACHABLE
        }

        is SSLException -> {
          // 502
          HttpStatus.BAD_GATEWAY to Message.ERROR_NETWORK_SSL
        }

        else -> {
          // 502
          HttpStatus.BAD_GATEWAY to Message.ERROR_NETWORK_BAD_GATEWAY
        }
      }

    return ResponseStatusException(status, i18n(message, host), original)
  }
}
