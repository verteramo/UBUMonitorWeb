/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package core

import org.gradle.api.Project
import shared.ProjectMetadata
import tools.jackson.core.util.DefaultIndenter
import tools.jackson.core.util.DefaultPrettyPrinter
import tools.jackson.databind.JsonNode
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.node.ArrayNode
import tools.jackson.databind.node.ObjectNode
import tools.jackson.dataformat.toml.TomlMapper
import tools.jackson.module.kotlin.readValue
import java.io.File

private val jsonMapper: JsonMapper =
  JsonMapper
    .builder()
    .findAndAddModules()
    .defaultPrettyPrinter(
      DefaultPrettyPrinter().apply {
        indentArraysWith(DefaultIndenter("  ", "\n"))
        indentObjectsWith(DefaultIndenter("  ", "\n"))
      },
    ).build()

private val tomlMapper: TomlMapper =
  TomlMapper
    .builder()
    .findAndAddModules()
    .build()

fun Project.projectMetadata(): ProjectMetadata {
  val jsonFile = rootProject.file("project.json")
  require(jsonFile.exists()) { "Missing project.json at ${jsonFile.absolutePath}" }
  return jsonMapper.readValue(jsonFile)
}

fun File.patchJson(vararg updates: Pair<String, Any>) =
  patchTree(jsonMapper, updates) { root ->
    jsonMapper.writerWithDefaultPrettyPrinter().writeValueAsString(root)
  }

fun File.patchToml(vararg updates: Pair<String, Any>) =
  patchTree(tomlMapper, updates) { root ->
    tomlMapper.writeValueAsString(root)
  }

private fun File.patchTree(
  mapper: ObjectMapper,
  updates: Array<out Pair<String, Any>>,
  serialize: (ObjectNode) -> String,
) {
  if (!exists()) return
  val root = mapper.readTree(readText(Charsets.UTF_8)) as? ObjectNode ?: return
  updates.forEach { (path, value) -> root.setPath(mapper, path.split("."), value) }
  writeText(serialize(root).trimEnd() + "\n", Charsets.UTF_8)
}

private fun JsonNode?.setPath(
  mapper: ObjectMapper,
  segments: List<String>,
  value: Any,
) {
  if (this == null || segments.isEmpty()) return
  val head = segments.first()
  val tail = segments.drop(1)
  val key = head.substringBefore("[")
  val bracket = head.substringAfter("[", "").substringBefore("]", "")

  when {
    bracket.contains("=") -> {
      val (field, expected) = bracket.split("=", limit = 2)
      val target = (path(key) as? ArrayNode)?.firstOrNull { it.path(field).asString("") == expected }
      target.setPath(mapper, tail, value)
    }

    bracket.isNotEmpty() -> {
      val array = path(key) as? ArrayNode ?: return
      val index = bracket.toInt()
      if (tail.isEmpty()) array.set(index, mapper.valueToTree(value)) else array[index].setPath(mapper, tail, value)
    }

    this is ObjectNode -> {
      if (tail.isEmpty()) set(head, mapper.valueToTree(value)) else get(head).setPath(mapper, tail, value)
    }
  }
}
