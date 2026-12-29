/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.logging

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.http.HttpHeaders
import org.springframework.stereotype.Component
import org.springframework.util.LinkedMultiValueMap
import org.springframework.web.util.UriComponents
import org.springframework.web.util.UriComponentsBuilder
import org.springframework.web.util.UriUtils
import java.net.URI
import java.nio.file.Path
import java.time.temporal.TemporalAccessor
import java.util.IdentityHashMap
import kotlin.reflect.KProperty1
import kotlin.reflect.KVisibility
import kotlin.reflect.full.memberProperties
import kotlin.reflect.jvm.isAccessible

/**
 * Redacts sensitive fields in HTTP messages, method arguments, and domain objects
 * using the rules defined in [LoggingProperties].
 *
 * @param properties redaction rules and mask token.
 */
@Component
@EnableConfigurationProperties(
  LoggingProperties::class,
)
class DataMasker(
  private val properties: LoggingProperties,
) {
  /**
   * Decodes query parameters from [builderFactory] in original order and masks sensitive values.
   *
   * @param builderFactory supplier providing the [UriComponentsBuilder] to sanitize.
   * @return sanitized [UriComponents], or `null` if construction or UTF-8 decoding fails.
   */
  private inline fun maskQuery(builderFactory: () -> UriComponentsBuilder): UriComponents? =
    runCatching {
      builderFactory().let { builder ->
        LinkedMultiValueMap<String, String>()
          .apply {
            builder.build().queryParams.forEach { (key, values) ->
              UriUtils.decode(key, Charsets.UTF_8).let { decodedKey ->
                if (decodedKey.lowercase() in properties.lcRedactedParams) {
                  add(decodedKey, properties.mask)
                } else {
                  addAll(decodedKey, values.map { UriUtils.decode(it, Charsets.UTF_8) })
                }
              }
            }
          }.let { builder.replaceQueryParams(it).build() }
      }
    }.getOrNull()

  /**
   * Masks cookie values in a `Cookie` or `Set-Cookie` header while preserving names and directives.
   *
   * @param headerValue raw cookie header value.
   * @param isSetCookie `true` for `Set-Cookie` headers, `false` for `Cookie` headers.
   * @return sanitized cookie header value.
   */
  private fun maskCookieHeader(
    headerValue: String,
    isSetCookie: Boolean,
  ): String =
    headerValue
      .split(';')
      .mapIndexed { index, part ->
        val trimmed = part.trim()
        if ('=' !in trimmed || (isSetCookie && index > 0)) {
          trimmed
        } else {
          "${trimmed.substringBefore('=')}=${properties.mask}"
        }
      }.joinToString("; ")

  /**
   * Checks whether [name] matches any configured sensitive parameter name.
   *
   * @param name parameter or property name.
   * @return `true` if [name] should be redacted.
   */
  private fun isSensitiveName(name: String?): Boolean = name != null && name.lowercase() in properties.lcRedactedParams

  /**
   * Checks whether [value] is a scalar or standard JDK value safe to format via `toString()`.
   *
   * @param value candidate object.
   * @return `true` if [value] does not require recursive property inspection.
   */
  private fun isLeafValue(value: Any): Boolean =
    value is CharSequence ||
      value is Number ||
      value is Boolean ||
      value is Enum<*> ||
      value is URI ||
      value is Path ||
      value is TemporalAccessor ||
      value.javaClass.name.startsWith(
        "java.",
      )

  /**
   * Recursively formats [value] while redacting sensitive properties and guarding against
   * circular references, excessive nesting, and missing GraalVM reflection metadata.
   *
   * @param value object to format.
   * @param visited identity map tracking already-visited references in the current traversal.
   * @param depth current recursion depth.
   * @return sanitized string representation of [value].
   */
  private fun formatObject(
    value: Any?,
    visited: IdentityHashMap<Any, Boolean>,
    depth: Int,
  ): String {
    if (value == null) return "null"
    if (isLeafValue(value)) return value.toString()

    val simpleName = value.javaClass.simpleName.ifEmpty { "Object" }
    if (depth > 3) return "$simpleName(...)"
    if (visited.put(value, true) != null) return "$simpleName(<circular>)"

    return when (value) {
      is Iterable<*> -> {
        val items = value.toList()
        if (items.size > 10) {
          "[${items.size} items]"
        } else {
          items.joinToString(prefix = "[", postfix = "]") { formatObject(it, visited, depth + 1) }
        }
      }

      is Map<*, *> -> {
        value.entries.joinToString(prefix = "{", postfix = "}") { (k, v) ->
          val keyStr = k?.toString()
          val valStr = if (isSensitiveName(keyStr)) properties.mask else formatObject(v, visited, depth + 1)
          "$keyStr=$valStr"
        }
      }

      else -> {
        val kClass = value::class
        if (kClass.java.packageName.startsWith("org.springframework")) {
          return simpleName
        }

        val props =
          runCatching {
            kClass.memberProperties.filter { it.visibility == KVisibility.PUBLIC }
          }.getOrNull()

        if (props.isNullOrEmpty()) { // Safe fallback for GraalVM Native Image when reflection metadata is unavailable:
          // avoid calling generated data-class toString() which could expose unredacted fields.
          return if (runCatching { kClass.isData }.getOrDefault(true)) {
            "$simpleName(${properties.mask})"
          } else {
            value.toString()
          }
        }

        props.joinToString(prefix = "$simpleName(", postfix = ")") { prop ->
          val formatted =
            if (isSensitiveName(prop.name)) {
              properties.mask
            } else {
              runCatching {
                @Suppress("UNCHECKED_CAST")
                val typedProp = prop as KProperty1<Any, *>
                typedProp.isAccessible = true
                formatObject(typedProp.get(value), visited, depth + 1)
              }.getOrDefault(properties.mask)
            }
          "${prop.name}=$formatted"
        }
      }
    }
  }

  /**
   * Formats [value] for logging, redacting it directly if [name] is sensitive or recursively
   * masking sensitive properties inside objects, collections, and maps.
   *
   * @param value object or scalar value to format.
   * @param name optional parameter or property name associated with [value].
   * @return sanitized string representation safe for logs.
   */
  fun mask(
    value: Any?,
    name: String? = null,
  ): String = if (isSensitiveName(name)) properties.mask else formatObject(value, IdentityHashMap(), 0)

  /**
   * Returns a decoded string representation of [uri] with sensitive query parameters masked.
   *
   * @param uri outgoing request URI.
   * @return sanitized URI string, or `null` if query decoding fails.
   */
  fun maskUri(uri: URI): String? = maskQuery { UriComponentsBuilder.fromUri(uri) }?.toString()

  /**
   * Formats [headers] as `Name: value` lines with sensitive headers and cookies masked.
   *
   * @param headers HTTP request or response headers.
   * @return newline-separated string of sanitized headers.
   */
  fun maskHeaders(headers: HttpHeaders): String =
    headers.headerSet().joinToString("\n") { (name, values) ->
      name.lowercase().let { lcName ->
        when (lcName) {
          in properties.lcRedactedHeaders -> properties.mask
          HttpHeaders.COOKIE.lowercase() -> values.joinToString(", ") { maskCookieHeader(it, false) }
          HttpHeaders.SET_COOKIE.lowercase() -> values.joinToString(", ") { maskCookieHeader(it, true) }
          else -> values.joinToString(", ")
        }.let { "$name: $it" }
      }
    }
}
