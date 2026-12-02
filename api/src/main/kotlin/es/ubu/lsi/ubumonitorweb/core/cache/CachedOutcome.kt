/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

import es.ubu.lsi.ubumonitorweb.core.client.ClientException
import org.springframework.http.HttpStatus

/**
 * Cacheable wrapper representing either an authorized payload or a cached `403 Forbidden`
 * response from Moodle, enabling negative caching without repeated upstream requests.
 *
 * @param T type of the cached domain payload when access is permitted.
 */
sealed interface CachedOutcome<out T> {
  /**
   * Successful upstream fetch whose [value] is safe to cache and return.
   *
   * @property value resolved domain payload.
   */
  data class Allowed<out T>(
    val value: T,
  ) : CachedOutcome<T>

  /**
   * Cached authorization denial (`403 Forbidden`) from Moodle.
   *
   * @property detail human-readable error message returned by Moodle.
   */
  data class Forbidden(
    val detail: String?,
  ) : CachedOutcome<Nothing>
}

/**
 * Executes [block] and wraps the result in [CachedOutcome.Allowed], converting any
 * `403 Forbidden` [ClientException] into [CachedOutcome.Forbidden] so Spring's `@Cacheable`
 * persists the denial in memory.
 *
 * Non-403 exceptions propagate normally without being cached.
 *
 * @param T type of the domain payload.
 * @param block upstream operation to execute on cache miss.
 * @return [CachedOutcome.Allowed] on success, or [CachedOutcome.Forbidden] on `403`.
 */
inline fun <T> catchForbidden(block: () -> T): CachedOutcome<T> =
  try {
    CachedOutcome.Allowed(block())
  } catch (ex: ClientException) {
    if (ex.statusCode == HttpStatus.FORBIDDEN) {
      CachedOutcome.Forbidden(ex.body.detail)
    } else {
      throw ex
    }
  }

/**
 * Unwraps [CachedOutcome.Allowed] or throws a `403 Forbidden` [ClientException] when
 * [CachedOutcome.Forbidden] was cached, preserving standard REST error handling.
 *
 * @param T type of the domain payload.
 * @return underlying payload when allowed.
 * @throws ClientException with [HttpStatus.FORBIDDEN] when access was denied.
 */
fun <T> CachedOutcome<T>.getOrThrow(): T =
  when (this) {
    is CachedOutcome.Allowed -> value
    is CachedOutcome.Forbidden -> throw ClientException(HttpStatus.FORBIDDEN, detail)
  }
