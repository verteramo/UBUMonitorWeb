/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import org.springframework.http.HttpStatusCode
import org.springframework.web.ErrorResponseException

/**
 * Represents either a successful upstream payload or a non-transient `4xx` client error,
 * allowing negative caching without repeating failing requests.
 *
 * @param T type of the cached domain payload.
 */
sealed interface CachedOutcome<out T> {
  companion object {
    /**
     * Executes [block] and wraps the result in [Success], converting `4xx` [ErrorResponseException]
     * failures into [ClientError] and rethrowing any other exception.
     *
     * @param T type of the domain payload.
     * @param block upstream operation to execute on cache miss.
     * @return [Success] on completion, or [ClientError] on `4xx` client error.
     */
    inline fun <T> catchClientError(block: () -> T): CachedOutcome<T> =
      try {
        Success(block())
      } catch (ex: ErrorResponseException) {
        if (ex.statusCode.is4xxClientError) {
          ClientError(ex.statusCode, ex.body.detail)
        } else {
          throw ex
        }
      }

    /**
     * Returns [Success.value] if present, or [defaultValue] if this outcome is a [ClientError].
     *
     * @param T type of the domain payload.
     * @param defaultValue fallback value returned on client error.
     * @return resolved payload or [defaultValue].
     */
    fun <T> CachedOutcome<T>.getOrDefault(defaultValue: T): T =
      when (this) {
        is Success -> value
        is ClientError -> defaultValue
      }
  }

  /**
   * Successful upstream fetch result.
   *
   * @property value resolved domain payload.
   */
  data class Success<out T>(
    val value: T,
  ) : CachedOutcome<T>

  /**
   * Cached `4xx` client error returned by the upstream service.
   *
   * @property status HTTP status code returned by Moodle.
   * @property detail human-readable error message, if available.
   */
  data class ClientError(
    val status: HttpStatusCode,
    val detail: String?,
  ) : CachedOutcome<Nothing>
}
