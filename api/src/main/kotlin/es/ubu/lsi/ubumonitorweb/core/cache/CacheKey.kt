/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.cache

/**
 * Composite cache key isolating entries by [partition] (e.g., user identifier)
 * and an optional [scope] (e.g., course identifier).
 *
 * @property partition top-level isolation identifier.
 * @property scope optional secondary isolation identifier.
 */
data class CacheKey
  @JvmOverloads
  constructor(
    val partition: Any,
    val scope: Any? = null,
  )
