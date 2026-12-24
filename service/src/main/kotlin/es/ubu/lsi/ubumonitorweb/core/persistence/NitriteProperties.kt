/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.persistence

import org.springframework.boot.context.properties.ConfigurationProperties

/**
 * Configuration properties for the embedded Nitrite database.
 *
 * @property fileName database file name resolved relative to `umw.core.system.base-directory`.
 * @property compress whether MVStore compression is enabled for the database file.
 */
@ConfigurationProperties("umw.core.persistence")
data class NitriteProperties(
  val fileName: String,
  val compress: Boolean,
)
