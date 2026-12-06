/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.springframework.boot.context.properties.ConfigurationProperties
import java.io.File

/**
 * System configuration properties bound under `umw.system` prefix.
 *
 * @property baseDirectory base directory used by application to store local data.
 * @property settingsFile file path for persisted application settings.
 */
@ConfigurationProperties("umw.system")
data class SystemProperties(
  val baseDirectory: File = File(System.getProperty("user.home"), ".umw"),
  val settingsFile: File = baseDirectory.resolve("settings.yaml"),
) {
  /** Resolved settings file anchored to [baseDirectory] when relative. */
  val resolvedSettingsFile: File
    get() = if (settingsFile.isAbsolute) settingsFile else baseDirectory.resolve(settingsFile)
}
