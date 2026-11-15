/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing the completion status of a course activity for a user.
 *
 * @property cmid course module identifier.
 * @property module module type name (e.g., `assign`, `quiz`, `forum`).
 * @property instance activity instance identifier within the module table.
 * @property state completion state code, or `null` if unavailable.
 * @property completedTs Unix timestamp when completion was recorded, or `null` if not completed.
 * @property tracking completion tracking mode configured for the activity.
 * @property overrideBy identifier of the user who overrode the completion state, or `null` if not overridden.
 * @property isEnabled whether completion tracking is enabled for this activity.
 * @property isValueUsed whether the completion state affects conditional availability or progress calculations.
 * @property isAutomatic whether completion is evaluated automatically rather than manually by the user.
 * @property isTrackedUser whether completion is tracked for the current user.
 * @property isUserVisible whether the activity is visible to the current user.
 * @property isOverallComplete whether the activity is considered overall complete.
 */
data class Completion(
  val cmid: Int,
  val module: String,
  val instance: Int,
  val state: Int?,
  val completedTs: Long?,
  val tracking: Int,
  val overrideBy: Int?,
  val isEnabled: Boolean,
  val isValueUsed: Boolean,
  val isAutomatic: Boolean,
  val isTrackedUser: Boolean,
  val isUserVisible: Boolean,
  val isOverallComplete: Boolean,
)
