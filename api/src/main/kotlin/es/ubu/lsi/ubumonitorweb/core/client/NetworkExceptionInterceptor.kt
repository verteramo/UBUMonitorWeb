package es.ubu.lsi.ubumonitorweb.core.client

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
import javax.net.ssl.SSLException

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class NetworkExceptionInterceptor : ClientHttpRequestInterceptor {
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
    val status =
      when (cause) {
        is SocketTimeoutException -> HttpStatus.GATEWAY_TIMEOUT

        // 504
        is UnknownHostException,
        is ConnectException,
        is NoRouteToHostException,
        is SocketException,
        // 503
        -> HttpStatus.SERVICE_UNAVAILABLE

        // 502
        is SSLException -> HttpStatus.BAD_GATEWAY

        // 502
        else -> HttpStatus.BAD_GATEWAY
      }

    return ResponseStatusException(status, "Host unreachable", original)
  }
}
