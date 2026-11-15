/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.boot.context.properties.ConfigurationProperties
import java.io.File

/**
 * System configuration properties bound under the `umw.system` prefix.
 *
 * @property publicRoutes set of route patterns accessible without authentication.
 * @property baseDirectory base directory used by the application to store local data.
 * @property preferencesFile YAML file where system preferences are persisted.
 * @property databaseFile file path for the embedded application database.
 */
@ConfigurationProperties("umw.system")
data class SystemProperties(
  val publicRoutes: Set<String> = emptySet(),
  val baseDirectory: File = File(System.getProperty("user.home"), ".umw"),
  val preferencesFile: File = baseDirectory.resolve("preferences.yaml"),
  val databaseFile: File = baseDirectory.resolve("database"),
)
