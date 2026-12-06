/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.intellij.lang.annotations.Language
import org.jsoup.Jsoup
import org.jsoup.safety.Safelist
import org.jsoup.select.Elements
import org.springframework.http.ResponseEntity
import java.io.InputStream
import java.nio.charset.Charset

/**
 * Utility object for parsing, sanitizing, and extracting data from HTML documents and HTTP responses.
 *
 * @see Jsoup
 */
object ScrapingExtensions {
  /**
   * Searches for the first match of [pattern] in this string.
   *
   * @receiver input string to search.
   * @param pattern regular expression pattern to match.
   * @return first [MatchResult] found, or `null` if no match occurs.
   */
  fun String.find(
    @Language("RegExp") pattern: String,
  ): MatchResult? = Regex(pattern).find(this)

  /**
   * Parses this HTML string and selects elements matching the CSS [query].
   *
   * @receiver HTML content as a string.
   * @param query CSS selector query.
   * @return collection of matching Jsoup [Elements] (empty if none match).
   */
  fun String.select(query: String): Elements = Jsoup.parse(this).select(query)

  /**
   * Selects HTML elements matching the CSS [query] from this HTTP response body.
   *
   * @receiver HTTP response containing an HTML body.
   * @param query CSS selector query.
   * @return collection of matching Jsoup [Elements] (empty if the body is absent or none match).
   */
  fun ResponseEntity<String>.select(query: String): Elements = body?.select(query) ?: Elements()

  /**
   * Parses HTML from this input stream and selects elements matching the CSS [query].
   *
   * @receiver input stream containing HTML content.
   * @param query CSS selector query.
   * @param charset character encoding used to decode the stream.
   * @param baseUri base URI used to resolve relative URLs.
   * @return collection of matching Jsoup [Elements] (empty if none match).
   */
  fun InputStream.select(
    query: String,
    charset: Charset = Charsets.UTF_8,
    baseUri: String = "",
  ): Elements = Jsoup.parse(this, charset.name(), baseUri).select(query)

  /**
   * CSRF session token (`sesskey`) extracted from hidden form inputs in the Moodle HTML response,
   * or `null` if absent.
   */
  val ResponseEntity<String>.sesskey: String?
    get() = select("input[name=sesskey]").first()?.attr("value")

  /**
   * Server timezone identifier extracted from the default timezone option (`value="99"`)
   * in Moodle's user profile edit form, or `null` if absent.
   */
  val ResponseEntity<String>.siteTimezone: String?
    get() =
      select("select#id_timezone option[value=\"99\"]")
        .first()
        ?.text()
        ?.find("\\((.+?)\\)")
        ?.groupValues
        ?.getOrNull(1)

  /**
   * Resolves relative `href` attributes on anchor elements and `src` attributes on image elements
   * within this HTML fragment against [baseUrl].
   *
   * @receiver HTML fragment string containing links or media sources.
   * @param baseUrl base URL used to resolve relative URLs.
   * @return HTML fragment body with resolved URLs where applicable.
   */
  fun String.resolveRelativeUrls(baseUrl: String): String =
    Jsoup.parseBodyFragment(this, baseUrl).let { fragment ->
      fragment.outputSettings().prettyPrint(false)

      fragment.select("a[href]").forEach { e ->
        e.absUrl("href").takeIf { it.isNotBlank() }?.let { e.attr("href", it) }
      }

      fragment.select("img[src]").forEach { e ->
        e.absUrl("src").takeIf { it.isNotBlank() }?.let { e.attr("src", it) }
      }

      fragment.body().html()
    }

  /**
   * Wraps this string in an HTML `<pre>` block after sanitizing its content with [Jsoup.clean]
   * and [Safelist.none], escaping HTML characters while preserving plain-text content.
   */
  val String.preformatted: String
    get() = "<pre>${Jsoup.clean(this, Safelist.none())}</pre>"

  /**
   * Whether this HTML input stream contains Moodle's standard `keywords` metadata marker
   * (`<meta name="keywords" content="moodle, ...">`).
   *
   * @receiver input stream containing HTML content.
   * @return `true` if the document declares Moodle as its leading keyword; `false` otherwise.
   * @see <a href="https://github.com/moodle/moodle/blob/main/public/lib/classes/output/core_renderer.php#L205">core_renderer.php</a>
   */
  val InputStream.hasMoodleKeyword: Boolean
    get() = select("meta[name=keywords]").first()?.attr("content")?.substringBefore(',') == "moodle"
}
