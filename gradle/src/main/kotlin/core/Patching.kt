/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package core

import tools.jackson.core.util.DefaultIndenter
import tools.jackson.core.util.DefaultPrettyPrinter
import tools.jackson.databind.JsonNode
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.node.ArrayNode
import tools.jackson.databind.node.ObjectNode
import java.io.File

/**
 * Contract for utilities that patch structured configuration files via dot-separated paths.
 */
interface FilePatcher {
  /**
   * Applies the given [updates] to [file] in place if it exists.
   *
   * @param file Target configuration file to modify.
   * @param updates Map of dot-separated property paths to their replacement values.
   */
  fun patchFile(
    file: File,
    updates: Map<String, Any>,
  )
}

/**
 * Base utility for patching tree-based configuration files (such as JSON) via dot-separated paths.
 *
 * Supports nested object navigation (`a.b.c`), zero-based array indexing (`items[0].name`),
 * and key-value array element matching (`permissions[identifier=shell:allow-execute].allow[0]`).
 *
 * @property mapper Jackson [ObjectMapper] configured for the target data format.
 */
abstract class TreePatcher(
  protected val mapper: ObjectMapper,
) : FilePatcher {
  /**
   * Serializes the modified [root] tree into its formatted string representation.
   */
  protected abstract fun serialize(root: ObjectNode): String

  override fun patchFile(
    file: File,
    updates: Map<String, Any>,
  ) {
    if (!file.exists()) return

    val root = mapper.readTree(file.readText(Charsets.UTF_8)) as? ObjectNode ?: return
    updates.forEach { (path, value) ->
      setByPath(root, path.split("."), value)
    }

    val formatted = serialize(root).trimEnd()
    file.writeText(formatted + "\n", Charsets.UTF_8)
  }

  /**
   * Recursively traverses [current] along [segments] and assigns [value] at the target leaf node.
   */
  private fun setByPath(
    current: JsonNode?,
    segments: List<String>,
    value: Any,
  ) {
    if (segments.isEmpty() || current == null) return

    val head = segments.first()
    val tail = segments.drop(1)
    val indexMatch = Regex("""^([^\[]+)\[(\d+)]$""").matchEntire(head)
    val filterMatch = Regex("""^([^\[]+)\[([^=]+)=([^\]]+)]$""").matchEntire(head)

    when {
      indexMatch != null -> {
        val key = indexMatch.groupValues[1]
        val index = indexMatch.groupValues[2].toInt()
        val array = (current as? ObjectNode)?.get(key) as? ArrayNode ?: return

        if (tail.isEmpty()) {
          array.set(index, mapper.valueToTree(value))
        } else {
          setByPath(array.get(index), tail, value)
        }
      }

      filterMatch != null -> {
        val key = filterMatch.groupValues[1]
        val filterField = filterMatch.groupValues[2]
        val filterValue = filterMatch.groupValues[3]
        val array = (current as? ObjectNode)?.get(key) as? ArrayNode ?: return
        val targetNode = array.firstOrNull { it.path(filterField).asString("") == filterValue } ?: return
        setByPath(targetNode, tail, value)
      }

      current is ObjectNode -> {
        if (tail.isEmpty()) {
          current.set(head, mapper.valueToTree(value))
        } else {
          setByPath(current.get(head), tail, value)
        }
      }
    }
  }
}

/**
 * Patches and serializes JSON configuration files while preserving consistent 2-space indentation and UTF-8 encoding.
 */
object JsonPatcher : TreePatcher(
  JsonMapper
    .builder()
    .defaultPrettyPrinter(
      DefaultPrettyPrinter().apply {
        indentArraysWith(DefaultIndenter("  ", "\n"))
        indentObjectsWith(DefaultIndenter("  ", "\n"))
      },
    ).build(),
) {
  override fun serialize(root: ObjectNode): String = mapper.writerWithDefaultPrettyPrinter().writeValueAsString(root)

  /**
   * Serializes [value] as formatted 2-space indented JSON into [file] using UTF-8 encoding.
   */
  fun writeJsonFile(
    file: File,
    value: Any,
  ) {
    file.parentFile?.mkdirs()
    val formatted = mapper.writerWithDefaultPrettyPrinter().writeValueAsString(value).trimEnd()
    file.writeText(formatted + "\n", Charsets.UTF_8)
  }
}

/**
 * Patches TOML files in place while preserving `[section]` headers, comments, and formatting.
 */
object TomlPatcher : FilePatcher {
  private val sectionRegex = Regex("""^\s*\[([^\]]+)]\s*$""")
  private val keyValueRegex = Regex("""^(\s*([A-Za-z0-9_-]+)\s*=\s*)(.+)$""")

  override fun patchFile(
    file: File,
    updates: Map<String, Any>,
  ) {
    if (!file.exists()) return

    var currentSection = ""
    val updatedLines =
      file.readLines(Charsets.UTF_8).map { line ->
        val sectionMatch = sectionRegex.matchEntire(line)
        if (sectionMatch != null) {
          currentSection = sectionMatch.groupValues[1].trim()
          return@map line
        }

        val kvMatch = keyValueRegex.matchEntire(line)
        if (kvMatch != null) {
          val prefix = kvMatch.groupValues[1]
          val key = kvMatch.groupValues[2]
          val fullPath = if (currentSection.isEmpty()) key else "$currentSection.$key"
          val newValue = updates[fullPath]
          if (newValue != null) {
            return@map "$prefix${formatTomlValue(newValue)}"
          }
        }

        line
      }

    file.writeText(updatedLines.joinToString("\n").trimEnd() + "\n", Charsets.UTF_8)
  }

  private fun formatTomlValue(value: Any): String =
    when (value) {
      is String -> "\"${value.replace("\\", "\\\\").replace("\"", "\\\"")}\""
      is Number, is Boolean -> value.toString()
      is Iterable<*> -> value.filterNotNull().joinToString(prefix = "[", postfix = "]") { formatTomlValue(it) }
      else -> "\"$value\""
    }
}
