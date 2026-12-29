/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * DTO representing the site and user information returned by Moodle's
 * `core_webservice_get_site_info` web service function.
 *
 * @property sitename display name of the Moodle site.
 * @property username login username of the authenticated user.
 * @property firstname given name of the authenticated user.
 * @property lastname family name of the authenticated user.
 * @property fullname full display name of the authenticated user.
 * @property lang current language code configured for the user.
 * @property userid unique Moodle user identifier.
 * @property siteurl base URL of the Moodle site.
 * @property userpictureurl raw URL of the user profile picture returned by Moodle, or `null` if unavailable.
 * @property userissiteadmin whether the user holds site administrator privileges, or `null` if unavailable.
 * @property usercanmanageownfiles whether the user is allowed to manage their own private files, or `null` if unavailable.
 * @property version numeric version string of the Moodle instance, or `null` if unavailable.
 * @property release human-readable release string of the Moodle instance, or `null` if unavailable.
 * @property functions collection of web service functions enabled for the authenticated token, or `null` if unavailable.
 */
data class MoodleSiteInfo(
  val sitename: String,
  val username: String,
  val firstname: String,
  val lastname: String,
  val fullname: String,
  val lang: String,
  val userid: Int,
  val siteurl: String,
  val userpictureurl: String?,
  val userissiteadmin: Boolean?,
  val usercanmanageownfiles: Boolean?,
  val version: String?,
  val release: String?,
  val functions: Collection<MoodleFunction>?,
)
