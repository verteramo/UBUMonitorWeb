/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Course group summary assigned to a Moodle participant.
 *
 * @property name display name of the course group.
 */
data class MoodleGroup(
  val name: String,
)
