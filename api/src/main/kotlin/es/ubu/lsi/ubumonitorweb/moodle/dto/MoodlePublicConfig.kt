/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.moodle.dto

/**
 * Public site configuration returned by Moodle's `tool_mobile_get_public_config` web service.
 *
 * @property sitename display name of the Moodle instance.
 * @property compactlogourl optional URL of the site's compact logo image.
 * @property typeoflogin authentication mode configured on the site (`1` = app, `2` = browser, `3` = embedded).
 * @property launchurl SSO/browser login entry URL when browser-based authentication is enabled.
 * @property authinstructions HTML instructions displayed on the login page.
 * @property maintenancemessage HTML message shown when the site is in maintenance mode.
 * @property maintenanceenabled flag indicating whether maintenance mode is active (`1` = enabled, `0` = disabled).
 * @property showloginform optional flag indicating whether the standard username/password form is shown (`1` = shown).
 * @property enablemobilewebservice flag indicating whether mobile web services are enabled (`1` = enabled, `0` = disabled).
 * @property tool_mfa_enabled optional flag indicating whether Moodle's multifactor authentication plugin is active.
 * @property wwwroot primary HTTP root URL of the Moodle site.
 * @property httpswwwroot HTTPS root URL of the Moodle site.
 */
data class MoodlePublicConfig(
  val sitename: String,
  val compactlogourl: String?,
  val typeoflogin: Int,
  val launchurl: String,
  val authinstructions: String,
  val maintenancemessage: String,
  val maintenanceenabled: Int,
  val showloginform: Int?,
  val enablemobilewebservice: Int,
  val tool_mfa_enabled: Boolean?,
  val wwwroot: String,
  val httpswwwroot: String,
)
