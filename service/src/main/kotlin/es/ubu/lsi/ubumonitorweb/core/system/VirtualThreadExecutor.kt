/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.security.core.context.SecurityContext
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.stereotype.Component
import org.springframework.web.context.request.RequestAttributes
import org.springframework.web.context.request.RequestContextHolder
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.Future

/**
 * Executes concurrent tasks on virtual threads while propagating the caller's web request
 * ([RequestAttributes]) and Spring Security ([SecurityContext]) contexts to each worker thread.
 *
 * Ensures request-scoped providers and security tokens resolve properly inside background tasks
 * and cleans up thread-local bindings once each task completes.
 */
@Component
class VirtualThreadExecutor {
  /**
   * Scoped execution handle bound to a virtual-thread-per-task [ExecutorService] and the caller's
   * captured [RequestAttributes] and [SecurityContext].
   *
   * @property executor underlying virtual-thread executor.
   * @property requestAttributes web request attributes captured from the calling thread.
   * @property securityContext security context captured from the calling thread.
   */
  class Scope internal constructor(
    private val executor: ExecutorService,
    private val requestAttributes: RequestAttributes?,
    private val securityContext: SecurityContext,
  ) {
    /**
     * Submits [block] to run asynchronously on a virtual thread with the captured caller contexts bound.
     *
     * @param T type returned by [block].
     * @param block operation to execute concurrently.
     * @return [Future] representing the pending computation result.
     */
    fun <T> submit(block: () -> T): Future<T> =
      executor.submit<T> {
        RequestContextHolder.setRequestAttributes(requestAttributes)
        SecurityContextHolder.setContext(securityContext)
        try {
          block()
        } finally {
          RequestContextHolder.resetRequestAttributes()
          SecurityContextHolder.clearContext()
        }
      }
  }

  /**
   * Opens a virtual-thread [Scope], executes [block], and waits for all submitted tasks
   * to complete before closing the underlying executor.
   *
   * @param T type returned by [block].
   * @param block orchestration block submitting concurrent tasks to the [Scope].
   * @return result produced by [block].
   */
  fun <T> run(block: Scope.() -> T): T {
    val requestAttributes = RequestContextHolder.getRequestAttributes()
    val securityContext = SecurityContextHolder.getContext()
    return Executors.newVirtualThreadPerTaskExecutor().use { executor ->
      Scope(executor, requestAttributes, securityContext).block()
    }
  }

  /**
   * Transforms every element in [items] concurrently on virtual threads using [transform],
   * preserving the original iteration order and propagating caller contexts to each task.
   *
   * @param T input element type.
   * @param R transformed element type.
   * @param items collection of elements to process in parallel.
   * @param transform mapping function applied to each element.
   * @return list of transformed results in the same order as [items].
   */
  fun <T, R> mapParallel(
    items: Iterable<T>,
    transform: (T) -> R,
  ): List<R> {
    val list = items.toList()
    if (list.isEmpty()) return emptyList()

    return run {
      list.map { item -> submit { transform(item) } }.map { it.get() }
    }
  }
}
