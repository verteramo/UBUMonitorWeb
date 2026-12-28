/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Configuration properties for the snapshot encryption secret stored in Moodle Private files.
 *
 * @property filename name of the secret file stored in the user's Private files area.
 * @property size length in bytes of newly generated encryption secrets.
 */
@ConfigurationProperties(prefix = "umw.secret")
data class SecretProperties(
  val filename: String,
  val size: Int,
)
