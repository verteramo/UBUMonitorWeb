/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import java.time.ZoneId
import java.time.ZoneOffset

/**
 * Utility object for normalizing and converting raw external values into domain-compatible types.
 *
 * @see es.ubu.lsi.ubumonitorweb.feature.resource.ResourceController
 * @see es.ubu.lsi.ubumonitorweb.moodle.client.ResourceClient
 */
object ConversionExtensions {
  /**
   * Converts this timezone string into a [ZoneId], falling back to [fallback] if blank,
   * unparseable, or set to Moodle's server-default sentinel (`"99"`).
   *
   * Supports standard IANA zone identifiers (e.g., `"Europe/Madrid"`) as well as numeric
   * UTC hour offsets (e.g., `"+1"`, `"-2"`).
   *
   * @receiver raw timezone identifier or numeric UTC offset string.
   * @param fallback default timezone identifier used when conversion fails or `"99"` is specified.
   * @return resolved [ZoneId] instance.
   */
  fun String?.toZoneId(fallback: String): ZoneId =
    takeIf { !isNullOrBlank() && this != "99" }?.let { raw ->
      runCatching { ZoneId.of(raw) }.getOrNull() ?: runCatching {
        ZoneId.ofOffset("UTC", ZoneOffset.ofTotalSeconds((raw.toDouble() * 3600).toInt()))
      }.getOrNull()
    } ?: ZoneId.of(fallback)
}
