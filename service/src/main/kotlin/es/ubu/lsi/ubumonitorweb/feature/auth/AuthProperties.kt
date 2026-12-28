/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import org.springframework.boot.context.properties.ConfigurationProperties
import java.time.Duration

/**
 * Configuration properties for authentication features (`umw.auth`).
 *
 * @property passport settings governing pending SSO [es.ubu.lsi.ubumonitorweb.domain.Passport] storage.
 * @property secret settings governing the snapshot encryption secret stored in Moodle Private files.
 */
@ConfigurationProperties("umw.feature.auth")
data class AuthProperties(
  val passport: PassportProperties,
  val secret: SecretProperties,
) {
  /**
   * Configuration properties for pending SSO passports (`umw.auth.passport`).
   *
   * @property maxSize maximum number of concurrent pending passports retained in memory.
   * @property ttl time-to-live before an unconsumed passport expires.
   */
  data class PassportProperties(
    val maxSize: Long,
    val ttl: Duration,
  )

  /**
   * Configuration properties for the snapshot encryption secret (`umw.auth.secret`).
   *
   * @property filename name of the secret file stored in the user's Private files area.
   * @property size length in bytes of newly generated encryption secrets.
   */
  data class SecretProperties(
    val filename: String,
    val size: Int,
  )
}
