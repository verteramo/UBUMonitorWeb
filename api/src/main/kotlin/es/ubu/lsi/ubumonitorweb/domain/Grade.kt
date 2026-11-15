/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.domain

/**
 * Domain model for representing a user's gradebook report within a course.
 *
 * @property courseId identifier of the course to which the grades belong.
 * @property userId identifier of the graded user.
 * @property grades list of individual grade items recorded for the user in the course.
 *
 * @see GradeItem
 */
data class Grade(
  val courseId: Long,
  val userId: Long,
  val grades: List<GradeItem>,
)
