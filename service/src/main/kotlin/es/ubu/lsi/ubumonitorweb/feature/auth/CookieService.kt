/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.feature.auth

import es.ubu.lsi.ubumonitorweb.core.logging.Loggable
import es.ubu.lsi.ubumonitorweb.persistence.VaultDocument
import org.apache.hc.client5.http.cookie.Cookie
import org.apache.hc.client5.http.cookie.CookieStore
import org.apache.hc.client5.http.impl.cookie.BasicClientCookie
import org.springframework.stereotype.Service

/**
 * Service for managing HTTP session cookies within the underlying [CookieStore].
 *
 * @param cookieStore Apache HttpClient cookie store shared across outgoing Moodle requests.
 *
 * @see VaultDocument.Vault.Cookie
 * @see AuthService
 */
@Service
@Loggable(logArgs = false)
class CookieService(
  private val cookieStore: CookieStore,
) {
  /**
   * Replaces all existing cookies in the store with the specified [cookies].
   *
   * @param cookies serializable vault cookies to load into the HTTP client store.
   */
  fun addCookie(vararg cookies: VaultDocument.Vault.Cookie) {
    cookieStore.clear()
    cookies.forEach { cookie ->
      cookieStore.addCookie(
        cookie.run {
          BasicClientCookie(name, value).also {
            it.domain = domain
            it.path = path
            it.isSecure = isSecure

            it.setAttribute(Cookie.DOMAIN_ATTR, domain)
            it.setAttribute(Cookie.PATH_ATTR, path)

            if (isSecure) {
              it.setAttribute(Cookie.SECURE_ATTR, "true")
            }
          }
        },
      )
    }
  }

  /**
   * Retrieves the first cookie from the store whose name starts with [namePrefix].
   *
   * @param namePrefix prefix of the target cookie name (e.g., `"MoodleSession"`).
   * @return matching cookie mapped to [VaultDocument.Vault.Cookie], or `null` if not found.
   */
  fun getCookie(namePrefix: String): VaultDocument.Vault.Cookie? =
    cookieStore.cookies.firstOrNull { it.name.startsWith(namePrefix) }?.let {
      VaultDocument.Vault.Cookie(
        name = it.name,
        path = it.path,
        value = it.value,
        domain = it.domain,
        isSecure = it.isSecure,
      )
    }

  /**
   * Removes all cookies from the store.
   */
  fun clearStore() = cookieStore.clear()
}
