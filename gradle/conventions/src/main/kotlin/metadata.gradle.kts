/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

// *****************************************************************************
// Tasks
// *****************************************************************************

// Synchronizes centralized metadata from root project.json to artifact config files
tasks.register("syncProjectMetadata") {
  group = "versioning"
  description = "Synchronizes centralized metadata from root project.json to artifacts config files."

  outputs.upToDateWhen { false }

  val projectMeta = metadata
  val projectJson = layout.projectDirectory.file("project.json").asFile
  val clientPackageJson = layout.projectDirectory.file("${projectMeta.clientDir}/package.json").asFile
  val clientAngularJson = layout.projectDirectory.file("${projectMeta.clientDir}/angular.json").asFile
  val clientManifestJson = layout.projectDirectory.file("${projectMeta.clientDir}/public/manifest.webmanifest").asFile
  val desktopCargoToml = layout.projectDirectory.file("${projectMeta.tauriDir}/Cargo.toml").asFile
  val desktopConfJson = layout.projectDirectory.file("${projectMeta.tauriDir}/tauri.conf.json").asFile
  val desktopCapsJson = layout.projectDirectory.file("${projectMeta.tauriDir}/capabilities/default.json").asFile

  inputs.file(projectJson)
  outputs.files(
    listOf(
      clientPackageJson,
      clientAngularJson,
      clientManifestJson,
      desktopCargoToml,
      desktopConfJson,
      desktopCapsJson,
    ).filter { it.exists() },
  )

  doLast {
    // Client: package.json
    clientPackageJson.patchJson(
      "name" to projectMeta.name,
      "version" to projectMeta.version,
      "scripts.tauri" to "cd ../tauri && npm exec --prefix ../${projectMeta.clientDir} -- tauri",
      "scripts.tauri:dev" to "cd ../tauri && npm exec --prefix ../${projectMeta.clientDir} -- tauri dev",
      "scripts.tauri:build" to "cd ../tauri && npm exec --prefix ../${projectMeta.clientDir} -- tauri build",
    )

    // Client: angular.json
    clientAngularJson.patchJson(
      "projects.${projectMeta.displayName}.architect.build.options.outputPath" to "dist/${projectMeta.name}",
    )

    // Client: manifest.webmanifest
    clientManifestJson.patchJson(
      "name" to projectMeta.displayName,
      "short_name" to projectMeta.shortName,
      "protocol_handlers[0].protocol" to "web+${projectMeta.callbackScheme}",
      "protocol_handlers[0].url" to "${projectMeta.callbackComponent}?${projectMeta.callbackParam}=%s",
    )

    // Desktop: Cargo.toml
    desktopCargoToml.patchToml(
      "package.authors" to projectMeta.authors,
      "package.description" to projectMeta.description,
      "package.license" to projectMeta.license,
      "package.name" to projectMeta.name,
      "package.repository" to projectMeta.repository,
      "package.version" to projectMeta.version,
    )

    val sidecar = "binaries/${projectMeta.name}-${projectMeta.serviceDir}"

    // Desktop: tauri.conf.json
    desktopConfJson.patchJson(
      "app.windows[0].title" to projectMeta.displayName,
      "build.beforeBuildCommand" to "npm run build --prefix ${projectMeta.clientDir}",
      "build.beforeDevCommand" to "npm start --prefix ${projectMeta.clientDir}",
      "build.frontendDist" to "../${projectMeta.clientDir}/dist/${projectMeta.name}/browser",
      "bundle.externalBin" to listOf(sidecar),
      "identifier" to "${projectMeta.group}.${projectMeta.name}",
      "plugins.deep-link.desktop.schemes" to listOf(projectMeta.callbackScheme),
      "productName" to projectMeta.displayName,
      "version" to projectMeta.version,
    )

    // Desktop: capabilities/default.json
    desktopCapsJson.patchJson(
      "permissions[identifier=shell:allow-execute].allow[0].name" to sidecar,
    )
  }
}
