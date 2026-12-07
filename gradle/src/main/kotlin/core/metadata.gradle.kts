/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package core

val projectMetadata = projectMetadata()

tasks.register("syncProjectMetadata") {
  group = "versioning"
  description = "Synchronizes centralized metadata from root project.json to Angular and Tauri config files."

  outputs.upToDateWhen { false }

  val metadata = projectMetadata
  val rootProjectJson = rootProject.file("project.json")
  val clientPackageJson = layout.projectDirectory.file("${metadata.clientDir}/package.json").asFile
  val clientAngularJson = layout.projectDirectory.file("${metadata.clientDir}/angular.json").asFile
  val clientManifestJson = layout.projectDirectory.file("${metadata.clientDir}/public/manifest.webmanifest").asFile
  val tauriCargoToml = layout.projectDirectory.file("${metadata.tauriDir}/Cargo.toml").asFile
  val tauriConfJson = layout.projectDirectory.file("${metadata.tauriDir}/tauri.conf.json").asFile
  val tauriCapsJson = layout.projectDirectory.file("${metadata.tauriDir}/capabilities/default.json").asFile

  inputs.file(rootProjectJson)
  outputs.files(
    listOf(
      clientPackageJson,
      clientAngularJson,
      clientManifestJson,
      tauriCargoToml,
      tauriConfJson,
      tauriCapsJson,
    ).filter { it.exists() },
  )

  doLast {
    // Client: package.json
    clientPackageJson.patchJson(
      "name" to metadata.name,
      "version" to metadata.version,
    )

    // Client: angular.json
    clientAngularJson.patchJson(
      "projects.${metadata.displayName}.architect.build.options.outputPath" to "dist/${metadata.name}",
    )

    // Client: manifest.webmanifest
    clientManifestJson.patchJson(
      "name" to metadata.displayName,
      "short_name" to metadata.shortName.uppercase(),
      "protocol_handlers[0].protocol" to metadata.pwaScheme,
      "protocol_handlers[0].url" to "${metadata.callbackComponent}?${metadata.callbackParam}=%s",
    )

    // Tauri: Cargo.toml
    tauriCargoToml.patchToml(
      "package.name" to metadata.name,
      "package.version" to metadata.version,
      "package.description" to metadata.description,
      "package.authors" to metadata.authors,
      "package.license" to metadata.license,
      "package.repository" to metadata.repository,
    )

    // Tauri: tauri.conf.json
    tauriConfJson.patchJson(
      "productName" to metadata.displayName,
      "version" to metadata.version,
      "identifier" to metadata.identifier,
      "build.beforeDevCommand" to "npm start --prefix ${metadata.clientDir}",
      "build.beforeBuildCommand" to "npm run build --prefix ${metadata.clientDir}",
      "build.frontendDist" to "../${metadata.clientDir}/dist/${metadata.name}/browser",
      "app.windows[0].title" to metadata.displayName,
      "bundle.externalBin" to listOf("binaries/${metadata.sidecarName}"),
      "plugins.deep-link.desktop.schemes" to listOf(metadata.desktopScheme),
    )

    // Tauri: capabilities/default.json
    tauriCapsJson.patchJson(
      "permissions[identifier=shell:allow-execute].allow[0].name" to "binaries/${metadata.sidecarName}",
    )
  }
}
