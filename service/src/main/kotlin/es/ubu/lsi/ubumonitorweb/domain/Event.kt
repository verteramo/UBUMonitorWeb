/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing a Moodle calendar event.
 *
 * @property id unique calendar event identifier.
 * @property name title of the event.
 * @property description detailed description of the event, or `null` if absent.
 * @property format text format identifier of [description].
 * @property courseId identifier of the associated course (`0` for site-wide or user events).
 * @property categoryId identifier of the associated course category, or `null` if not applicable.
 * @property groupId identifier of the associated course group, or `null` if not applicable.
 * @property userId identifier of the user who owns or created the event, or `null` if not applicable.
 * @property repeatId parent event identifier for recurring event series, or `null` if standalone.
 * @property module module type name if the event is linked to an activity, or `null` otherwise.
 * @property instance activity instance identifier if linked to a module, or `null` otherwise.
 * @property type event scope or type (e.g., `site`, `category`, `course`, `group`, `user`, `due`).
 * @property startTs Unix timestamp when the event starts.
 * @property durationTs duration of the event in seconds.
 * @property isVisible whether the event is visible to users.
 * @property uuid universally unique identifier for external or imported calendar events, or `null` if absent.
 * @property sequence revision sequence number of the event.
 * @property modifiedTs Unix timestamp when the event was last modified.
 * @property subscriptionId calendar subscription identifier if imported from an external feed, or `null` otherwise.
 */
data class Event(
  val id: Int,
  val name: String,
  val description: String?,
  val format: Int,
  val courseId: Int,
  val categoryId: Int?,
  val groupId: Int?,
  val userId: Int?,
  val repeatId: Int?,
  val module: String?,
  val instance: Int?,
  val type: String,
  val startTs: Long,
  val durationTs: Long,
  val isVisible: Boolean,
  val uuid: String?,
  val sequence: Int,
  val modifiedTs: Long,
  val subscriptionId: Int?,
)
