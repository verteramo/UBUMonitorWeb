/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import org.gradle.api.Project
import shared.ProjectMetadata
import tools.jackson.core.util.DefaultIndenter
import tools.jackson.core.util.DefaultPrettyPrinter
import tools.jackson.databind.JsonNode
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.SerializationFeature
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.node.ArrayNode
import tools.jackson.databind.node.ObjectNode
import tools.jackson.dataformat.toml.TomlMapper
import tools.jackson.module.kotlin.readValue
import java.io.File

/**
 * Regular expression to extract a property key and optional bracket selector
 * (e.g., `windows[0]` or `permissions[identifier=shell:allow-execute]`).
 */
private val bracketRegex = Regex("""([^\[]+)(?:\[(.*)])?""")

/**
 * Regular expression to extract the field name and expected value from a bracket filter
 * (e.g., `identifier=shell:allow-execute`).
 */
private val equalRegex = Regex("""([^=]+)=(.*)""")

/**
 * Recursively traverses and updates a [JsonNode] tree at the specified dot-separated [path].
 *
 * Supports:
 * - Standard object properties (`a.b.c`)
 * - Zero-based array indices (`items[0]`)
 * - Conditional array element matching (`permissions[identifier=shell:allow-execute]`)
 *
 * @param mapper The [ObjectMapper] used to convert [value] into a [JsonNode].
 * @param path Dot-separated path to the target node, or `null` if no further traversal is needed.
 * @param value The new value to assign at the resolved target node.
 */
private fun JsonNode.setPath(
  mapper: ObjectMapper,
  path: String?,
  value: Any,
) {
  path?.takeIf { it.isNotBlank() }?.split(".", limit = 2)?.run { Pair(get(0), getOrNull(1)) }?.let { (head, tail) ->
    bracketRegex.find(head)?.destructured?.let { (key, bracket) ->
      when {
        bracket.isNotBlank() -> {
          (path(key) as? ArrayNode)?.let { node ->
            (
              equalRegex.matchEntire(bracket)?.destructured?.let { (field, expected) ->
                node.indexOfFirst { it.path(field).asString() == expected }.takeIf { it >= 0 }
              } ?: bracket.toIntOrNull()
            )?.let { index ->
              tail?.let { node[index]?.setPath(mapper, it, value) }
                ?: node.set(index, mapper.valueToTree(value))
            }
          }
        }

        this is ObjectNode -> {
          tail?.let { get(head)?.setPath(mapper, it, value) }
            ?: set(head, mapper.valueToTree(value))
        }
      }
    }
  }
}

/**
 * Parses this [File] using [mapper], applies all path-value [updates], and writes the
 * serialized result back to disk with a trailing newline if the file exists.
 *
 * @param mapper The [ObjectMapper] responsible for reading and serializing the document format.
 * @param updates Pairs of dot-separated paths and their corresponding replacement values.
 */
private fun File.patchTree(
  mapper: ObjectMapper,
  updates: Array<out Pair<String, Any>>,
) {
  takeIf { exists() }?.run {
    mapper.readTree(readText()).let {
      updates.forEach { (path, value) ->
        it.setPath(mapper, path, value)
      }

      writeText(mapper.writeValueAsString(it).trimEnd() + "\n")
    }
  }
}

/**
 * Preconfigured [JsonMapper] with automatic module discovery and indented array/object formatting.
 */
private val jsonMapper =
  JsonMapper
    .builder()
    .findAndAddModules()
    .enable(SerializationFeature.INDENT_OUTPUT)
    .defaultPrettyPrinter(
      DefaultPrettyPrinter().withArrayIndenter(DefaultIndenter.SYSTEM_LINEFEED_INSTANCE),
    ).build()

/**
 * Preconfigured [TomlMapper] with automatic module discovery for reading and writing TOML files.
 */
private val tomlMapper = TomlMapper.builder().findAndAddModules().build()

/**
 * Updates one or more JSON entries in this [File] in place.
 *
 * @param updates Pairs of dot-separated target paths and the new values to set.
 * @see setPath for supported path expressions.
 */
fun File.patchJson(vararg updates: Pair<String, Any>) = patchTree(jsonMapper, updates)

/**
 * Updates one or more TOML entries in this [File] in place.
 *
 * @param updates Pairs of dot-separated target paths and the new values to set.
 * @see setPath for supported path expressions.
 */
fun File.patchToml(vararg updates: Pair<String, Any>) = patchTree(tomlMapper, updates)

/**
 * Cached instance of [ProjectMetadata] loaded from the root `project.json` file.
 */
private var projectMetadata: ProjectMetadata? = null

/**
 * Provides lazy, cached access to the centralized [ProjectMetadata] defined in `project.json`.
 */
val Project.metadata: ProjectMetadata
  get() =
    projectMetadata ?: jsonMapper
      .readValue<ProjectMetadata>(rootProject.file("project.json"))
      .also { projectMetadata = it }
