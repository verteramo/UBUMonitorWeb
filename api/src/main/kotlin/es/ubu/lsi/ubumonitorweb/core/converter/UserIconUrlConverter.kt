/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.converter

import tools.jackson.databind.util.StdConverter

/**
 * Converter for rewriting Moodle user avatar URLs into internal API paths.
 *
 * Moodle requires either an active session cookie or a web service token to download
 * protected user icons. Routing these URLs through an internal controller allows the
 * application to transparently inject the required authentication credentials before
 * fetching the resource from Moodle.
 *
 * @see StdConverter
 * @see es.ubu.lsi.ubumonitorweb.feature.resource.ResourceController
 * @see es.ubu.lsi.ubumonitorweb.moodle.client.ResourceClient
 */
class UserIconUrlConverter : StdConverter<String, String>() {
  /**
   * Regular expression matching Moodle user avatar URLs to capture the user identifier and icon size.
   */
  private val pattern = Regex("""/(\d+)/user/icon/[^/]+/([^/?]+)""")

  /**
   * Extracts the user identifier and icon size to build the local resource path.
   *
   * @param value original avatar URL returned by Moodle.
   * @return formatted internal resource path, or `null` if [value] is null, blank, or does not match the pattern.
   */
  override fun convert(value: String?): String? =
    value?.takeIf { it.isNotBlank() }?.let {
      pattern.find(it)?.destructured?.let { (id, size) ->
        "/api/resources/user-icon/$id/$size"
      }
    }
}
