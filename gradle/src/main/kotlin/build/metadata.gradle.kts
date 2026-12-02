/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package build

import core.JsonPatcher
import core.TomlPatcher
import core.projectMetadata

val projectMetadata = projectMetadata()

// Propagates centralized project.* metadata from gradle.properties into Angular and Tauri files
tasks.register("syncProjectMetadata") {
  group = "versioning"
  description = "Synchronizes centralized metadata from gradle.properties to Angular and Tauri files."

  // Always run to restore target files if modified manually outside Gradle
  outputs.upToDateWhen { false }

  val metadata = projectMetadata
  val clientPackageJson = layout.projectDirectory.file("${metadata.clientDir}/package.json").asFile
  val clientAngularJson = layout.projectDirectory.file("${metadata.clientDir}/angular.json").asFile
  val clientManifestJson = layout.projectDirectory.file("${metadata.clientDir}/public/manifest.webmanifest").asFile
  val clientMetadataJson = layout.projectDirectory.file("${metadata.clientDir}/src/environments/metadata.json").asFile
  val tauriCargoToml = layout.projectDirectory.file("${metadata.tauriDir}/Cargo.toml").asFile
  val tauriConfJson = layout.projectDirectory.file("${metadata.tauriDir}/tauri.conf.json").asFile
  val tauriCapsJson = layout.projectDirectory.file("${metadata.tauriDir}/capabilities/default.json").asFile
  val tauriMetadataJson = layout.projectDirectory.file("${metadata.tauriDir}/src/metadata.json").asFile

  inputs.properties(metadata.asInputMap())
  outputs.files(
    listOf(
      clientPackageJson,
      clientAngularJson,
      clientManifestJson,
      tauriCargoToml,
      tauriConfJson,
      tauriCapsJson,
    ).filter { it.exists() } + listOf(clientMetadataJson, tauriMetadataJson),
  )

  doLast {
    /* ****************************************************************************
     * Client: package.json
     *****************************************************************************/
    JsonPatcher.patchFile(
      clientPackageJson,
      mapOf(
        "name" to metadata.name,
        "version" to metadata.version,
      ),
    )

    /* ****************************************************************************
     * Client: angular.json
     *****************************************************************************/
    JsonPatcher.patchFile(
      clientAngularJson,
      mapOf(
        "projects.${metadata.displayName}.architect.build.options.outputPath" to "dist/${metadata.name}",
      ),
    )

    /* ****************************************************************************
     * Client: manifest.webmanifest
     *****************************************************************************/
    JsonPatcher.patchFile(
      clientManifestJson,
      mapOf(
        "name" to metadata.displayName,
        "short_name" to metadata.shortName.uppercase(),
        "protocol_handlers[0].protocol" to metadata.pwaScheme,
        "protocol_handlers[0].url" to "${metadata.callbackComponent}?${metadata.callbackParam}=%s",
      ),
    )

    /* ****************************************************************************
     * Client: metadata.json
     *****************************************************************************/
    JsonPatcher.writeJsonFile(clientMetadataJson, metadata)

    /* ****************************************************************************
     * Tauri: Cargo.toml
     *****************************************************************************/
    TomlPatcher.patchFile(
      tauriCargoToml,
      mapOf(
        "package.name" to metadata.name,
        "package.version" to metadata.version,
        "package.description" to metadata.description,
        "package.authors" to listOf(metadata.author),
        "package.license" to metadata.license,
        "package.repository" to metadata.repository,
      ),
    )

    /* ****************************************************************************
     * Tauri: tauri.conf.json
     *****************************************************************************/
    JsonPatcher.patchFile(
      tauriConfJson,
      mapOf(
        "productName" to metadata.displayName,
        "version" to metadata.version,
        "identifier" to metadata.identifier,
        "build.beforeDevCommand" to "npm start --prefix ${metadata.clientDir}",
        "build.beforeBuildCommand" to "npm run build --prefix ${metadata.clientDir}",
        "build.frontendDist" to "../${metadata.clientDir}/dist/${metadata.name}/browser",
        "app.windows[0].title" to metadata.displayName,
        "bundle.externalBin" to listOf("binaries/${metadata.sidecarName}"),
        "plugins.deep-link.desktop.schemes" to listOf(metadata.desktopScheme),
      ),
    )

    /* ****************************************************************************
     * Tauri: capabilities/default.json
     *****************************************************************************/
    JsonPatcher.patchFile(
      tauriCapsJson,
      mapOf(
        "permissions[identifier=shell:allow-execute].allow[0].name" to "binaries/${metadata.sidecarName}",
      ),
    )

    /* ****************************************************************************
     * Tauri: src/metadata.json
     *****************************************************************************/
    JsonPatcher.writeJsonFile(tauriMetadataJson, metadata)
  }
}
