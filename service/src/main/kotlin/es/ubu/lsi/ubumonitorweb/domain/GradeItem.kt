/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing an individual gradebook entry for a user.
 *
 * @property id unique grade item identifier.
 * @property cmid course module identifier if linked to an activity, or `null` otherwise.
 * @property name display name of the grade item, or `null` if unnamed.
 * @property type grade item type (e.g., `mod`, `manual`, `category`, `course`).
 * @property module module type name if [type] is `mod`, or `null` otherwise.
 * @property instance instance identifier of the underlying activity or grade category.
 * @property number item number used when a module produces multiple grade items, or `null` if not applicable.
 * @property category parent grade category identifier, or `null` if at the root level.
 * @property weight normalized aggregation weight of the item within its parent category, or `null` if unweighted.
 * @property value raw numeric grade achieved by the user, or `null` if ungraded.
 * @property minValue minimum possible grade value, or `null` if undefined.
 * @property maxValue maximum possible grade value, or `null` if undefined.
 * @property isUserLocked whether the user's individual grade entry is locked from updates.
 * @property isLocked whether the grade item itself is locked at the item level.
 * @property isHidden whether the grade item is hidden from students.
 * @property isOverridden whether the user's grade was manually overridden in the gradebook.
 * @property needsUpdate whether the grade requires recalculation.
 * @property isHiddenByDate whether the grade is hidden until a scheduled release date.
 * @property submittedTs Unix timestamp when the work was submitted, or `null` if not submitted.
 * @property gradedTs Unix timestamp when the grade was assigned, or `null` if ungraded.
 * @property status grading workflow or submission status, or `null` if unavailable.
 * @property feedback instructor feedback text or HTML, or `null` if none provided.
 *
 * @see Grade
 */
data class GradeItem(
  val id: Int,
  val cmid: Int?,
  val name: String?,
  val type: String,
  val module: String?,
  val instance: Int,
  val number: Int?,
  val category: Int?,
  val weight: Double?,
  val value: Double?,
  val minValue: Double?,
  val maxValue: Double?,
  val isUserLocked: Boolean,
  val isLocked: Boolean,
  val isHidden: Boolean,
  val isOverridden: Boolean,
  val needsUpdate: Boolean,
  val isHiddenByDate: Boolean,
  val submittedTs: Long?,
  val gradedTs: Long?,
  val status: String?,
  val feedback: String?,
)
