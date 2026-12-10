/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package es.ubu.lsi.ubumonitorweb.core.system

import org.commonmark.Extension
import org.commonmark.ext.autolink.AutolinkExtension
import org.commonmark.ext.gfm.tables.TablesExtension
import org.commonmark.parser.Parser
import org.commonmark.renderer.html.HtmlRenderer
import org.springframework.stereotype.Service

/**
 * Service for rendering Markdown content into HTML.
 */
@Service
class MarkdownService {
  private val extensions: List<Extension> =
    listOf(
      TablesExtension.create(),
      AutolinkExtension.create(),
    )

  private val parser: Parser = Parser.builder().extensions(extensions).build()

  private val renderer: HtmlRenderer = HtmlRenderer.builder().extensions(extensions).build()

  /**
   * Renders [markdown] to HTML.
   *
   * @param markdown Markdown source text.
   * @return rendered HTML string.
   */
  fun toHtml(markdown: String): String = renderer.render(parser.parse(markdown))
}
