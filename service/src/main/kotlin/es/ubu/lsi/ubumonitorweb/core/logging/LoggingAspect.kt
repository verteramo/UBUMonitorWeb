/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logging

import io.github.oshai.kotlinlogging.KotlinLogging
import org.aspectj.lang.ProceedingJoinPoint
import org.aspectj.lang.annotation.Around
import org.aspectj.lang.annotation.Aspect
import org.aspectj.lang.reflect.MethodSignature
import org.springframework.stereotype.Component
import kotlin.reflect.full.valueParameters
import kotlin.reflect.jvm.kotlinFunction
import kotlin.time.measureTimedValue

/**
 * Aspect tracing execution of classes and methods annotated with [Loggable],
 * redacting sensitive arguments and return values via [DataMasker].
 *
 * @param masker sanitizer used to redact sensitive arguments and return values.
 */
@Aspect
@Component
class LoggingAspect(
  private val masker: DataMasker,
) {
  private val logger = KotlinLogging.logger {}

  /**
   * Resolves the effective [Loggable] annotation from the intercepted method or its declaring class.
   *
   * @param joinPoint intercepted method invocation.
   * @return resolved [Loggable] annotation, or `null` if unavailable.
   */
  private fun resolveLoggable(joinPoint: ProceedingJoinPoint): Loggable? {
    val signature = joinPoint.signature as? MethodSignature ?: return null
    return signature.method.getAnnotation(Loggable::class.java)
      ?: joinPoint.target.javaClass.getAnnotation(Loggable::class.java)
  }

  /**
   * Formats intercepted method arguments as `name=value` pairs with sensitive values masked.
   *
   * @param joinPoint intercepted method invocation.
   * @return comma-separated sanitized argument list.
   */
  private fun formatArguments(joinPoint: ProceedingJoinPoint): String {
    val signature = joinPoint.signature as? MethodSignature ?: return ""
    val paramNames =
      runCatching {
        signature.method.kotlinFunction
          ?.valueParameters
          ?.map { it.name }
      }.getOrNull() ?: signature.parameterNames?.toList().orEmpty()

    return joinPoint.args
      .mapIndexed { index, arg ->
        val name = paramNames.getOrNull(index)
        val masked = masker.mask(arg, name)
        if (name != null) "$name=$masked" else masked
      }.joinToString(", ")
  }

  /**
   * Intercepts methods inside `@Loggable` classes or annotated with `@Loggable`, logging
   * entry arguments at `TRACE`, completion duration at `DEBUG`, and failures at `WARN`.
   *
   * @param joinPoint intercepted method invocation.
   * @return result returned by the target method.
   */
  @Around(
    "@within(es.ubu.lsi.ubumonitorweb.core.logging.Loggable) || @annotation(es.ubu.lsi.ubumonitorweb.core.logging.Loggable)",
  )
  fun aroundLoggable(joinPoint: ProceedingJoinPoint): Any? {
    val loggable = resolveLoggable(joinPoint) ?: return joinPoint.proceed()
    val targetName = "${joinPoint.target.javaClass.simpleName}.${joinPoint.signature.name}"

    logger.trace {
      val args = if (loggable.logArgs) formatArguments(joinPoint) else "..."
      "-> $targetName($args)"
    }

    return try {
      val (result, duration) = measureTimedValue { joinPoint.proceed() }

      logger.debug {
        val suffix = if (loggable.logResult) " -> ${masker.mask(result)}" else ""
        "<- $targetName (${duration.inWholeMilliseconds} ms)$suffix"
      }

      result
    } catch (ex: Throwable) {
      logger.warn { "!! $targetName failed: ${ex.javaClass.simpleName} (${ex.message})" }
      throw ex
    }
  }
}
