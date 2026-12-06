/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Generic wrapper for JSON responses returned by Moodle's internal AJAX service (`lib/ajax/service.php`).
 *
 * @param T type of the unwrapped payload.
 * @property data response payload returned by the invoked AJAX method.
 */
data class MoodleAjaxResponse<T>(
  val data: T,
)
