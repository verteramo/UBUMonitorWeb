/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Response returned by Moodle's `tool_mobile_get_autologin_key` web service.
 *
 * @property key single-use autologin key valid for a short time window.
 * @property autologinurl Moodle endpoint URL used to exchange [key] for an authenticated browser session.
 */
data class MoodleAutologinKey(
  val key: String,
  val autologinurl: String,
)
