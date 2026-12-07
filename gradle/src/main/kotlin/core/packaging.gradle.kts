/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

package core

plugins { base }

val projectMetadata = projectMetadata()

// Tasks
val syncProjectMetadataTaskName = ":syncProjectMetadata"
val cleanTaskName = "clean"
val bootWarTaskName = "bootWar"
val nativeCompileTaskName = "nativeCompile"
val processResourcesTaskName = "processResources"
val serviceBootPackageTaskName = "serviceBootPackage"
val serviceNativePackageTaskName = "serviceNativePackage"

// Directories
val serviceNativeOutputDir =
  layout.projectDirectory.dir("${projectMetadata.serviceDir}/build/native/$nativeCompileTaskName").asFile
val serviceStaticResourcesDir =
  layout.projectDirectory.dir("${projectMetadata.serviceDir}/src/main/resources/static").asFile

val clientDir = layout.projectDirectory.dir(projectMetadata.clientDir).asFile
val clientDistDir = layout.projectDirectory.dir("${projectMetadata.clientDir}/dist").asFile
val clientDistBrowserDir =
  layout.projectDirectory.dir("${projectMetadata.clientDir}/dist/${projectMetadata.name}/browser").asFile

val tauriDir = layout.projectDirectory.dir(projectMetadata.tauriDir).asFile
val tauriBinariesDir = layout.projectDirectory.dir("${projectMetadata.tauriDir}/binaries").asFile

/* ****************************************************************************
 * Service tasks
 *****************************************************************************/

// Removes embedded Angular files from the API static resources directory
val serviceCleanStaticResourcesTask =
  tasks.register("serviceCleanStaticResources") {
    group = "build"
    description = "Cleans embedded Angular files from API's static resources directory."

    val source = clientDistBrowserDir
    val target = serviceStaticResourcesDir

    doLast {
      source.takeIf { it.exists() }?.let { dir ->
        dir
          .walkBottomUp()
          .map { it.relativeTo(dir).path }
          .filter { it.isNotBlank() }
          .map { File(target, it) }
          .filter { it.exists() }
          .forEach(File::delete)
      }
    }
  }

/* ****************************************************************************
 * Client tasks
 *****************************************************************************/

// Installs npm dependencies and builds the Angular production bundle
val clientBuildTask =
  tasks.register<Exec>("clientBuild") {
    group = "build"
    description = "Installs dependencies and builds the Angular client."

    val isWindows = System.getProperty("os.name").lowercase().contains("win")
    val npmCommand = if (isWindows) "npm.cmd" else "npm"

    dependsOn(syncProjectMetadataTaskName)
    workingDir = clientDir

    // Track client configuration and source files for incremental builds
    inputs.files(
      File(workingDir, "package.json"),
      File(workingDir, "package-lock.json"),
      File(workingDir, "angular.json"),
      File(workingDir, "tsconfig.json"),
      File(workingDir, "tsconfig.app.json"),
    )
    inputs.dir(File(workingDir, "src"))
    outputs.dir(clientDistBrowserDir)

    commandLine(
      if (isWindows) "cmd" else "sh",
      if (isWindows) "/c" else "-c",
      "$npmCommand ci && $npmCommand run build",
    )
  }

// Copies the compiled Angular bundle into the API static resources folder
val clientCopyTask =
  tasks.register<Copy>("clientCopy") {
    group = "build"
    description = "Copies Angular client application to API's static resources directory."
    dependsOn(clientBuildTask)
    from(clientDistBrowserDir)
    into(serviceStaticResourcesDir)
  }

// Deletes the Angular build output directory
val clientCleanTask =
  tasks.register<Delete>("clientClean") {
    group = "build"
    description = "Cleans Angular build output directory (${projectMetadata.clientDir}/dist)."
    mustRunAfter(serviceCleanStaticResourcesTask)
    delete(clientDistDir)
  }

/* ****************************************************************************
 * Container tasks
 *****************************************************************************/

// Removes staged sidecar binaries and runs Cargo clean in the Tauri directory
val tauriCleanTask =
  tasks.register<Exec>("tauriClean") {
    group = "build"
    description = "Cleans Tauri Cargo build artifacts and sidecar binaries."

    val binariesDirectory = tauriBinariesDir

    doFirst {
      binariesDirectory.deleteRecursively()
    }

    workingDir = tauriDir
    commandLine("cargo", "clean")
  }

/* ****************************************************************************
 * Global clean
 *****************************************************************************/

// Hooks backend, frontend, static assets, and Tauri cleanup into the root clean task
tasks.named(cleanTaskName) {
  dependsOn(
    ":${projectMetadata.serviceDir}:$cleanTaskName",
    clientCleanTask,
    serviceCleanStaticResourcesTask,
    tauriCleanTask,
  )
}

/* ****************************************************************************
 * Server Packaging (WAR & Native Executable)
 *****************************************************************************/

/**
 * Registers a backend packaging task that embeds the compiled Angular client
 * into static resources before packaging and cleans up temporary assets afterward.
 *
 * @param packagingTaskName Name of the root packaging task to register.
 * @param packagingDescription Description for the registered root packaging task.
 * @param targetProjectName Gradle subproject name hosting the backend service.
 * @param targetTaskName Packaging task name in the target subproject (e.g., `bootWar`, `nativeCompile`).
 * @param copyTask Task provider that stages client assets into backend static resources.
 * @param cleanTask Task provider that removes temporary client assets once packaging finishes.
 */
fun registerClientEmbeddingTask(
  packagingTaskName: String,
  packagingDescription: String,
  targetProjectName: String,
  targetTaskName: String,
  copyTask: TaskProvider<Copy>,
  cleanTask: TaskProvider<Task>,
): TaskProvider<Task> {
  project(":$targetProjectName")
    .tasks
    .matching {
      it.name == processResourcesTaskName || it.name == targetTaskName
    }.configureEach {
      mustRunAfter(copyTask)
    }

  return tasks.register(packagingTaskName) {
    group = "build"
    description = packagingDescription
    dependsOn(copyTask, ":$targetProjectName:$targetTaskName")
    finalizedBy(cleanTask)
  }
}

// Packages the Spring Boot WAR with the compiled Angular frontend embedded
val serviceBootPackageTask =
  registerClientEmbeddingTask(
    packagingTaskName = serviceBootPackageTaskName,
    packagingDescription = "Runs :${projectMetadata.serviceDir}:$bootWarTaskName with Angular client embedded.",
    targetProjectName = projectMetadata.serviceDir,
    targetTaskName = bootWarTaskName,
    copyTask = clientCopyTask,
    cleanTask = serviceCleanStaticResourcesTask,
  )

// Compiles the GraalVM native executable with the compiled Angular frontend embedded
val serviceNativePackageTask =
  registerClientEmbeddingTask(
    packagingTaskName = serviceNativePackageTaskName,
    packagingDescription = "Runs :${projectMetadata.serviceDir}:$nativeCompileTaskName with Angular client embedded.",
    targetProjectName = projectMetadata.serviceDir,
    targetTaskName = nativeCompileTaskName,
    copyTask = clientCopyTask,
    cleanTask = serviceCleanStaticResourcesTask,
  )

/* ****************************************************************************
 * Tauri Standalone Packaging & Native Sidecar
 *****************************************************************************/

// Stages the compiled native API binary with target triple and companion libraries for Tauri
val tauriPrepareSidecarTask =
  tasks.register<Copy>("tauriPrepareSidecar") {
    group = "build"
    description = "Compiles native API binary and places it in ${projectMetadata.tauriDir}/binaries with target triple."

    val metadata = projectMetadata
    val binariesDirectory = tauriBinariesDir

    dependsOn(syncProjectMetadataTaskName, serviceNativePackageTask)

    doFirst {
      binariesDirectory.deleteRecursively()
    }

    // Resolve host target triple required by Tauri externalBin convention
    val osName = System.getProperty("os.name").lowercase()
    val osArch = System.getProperty("os.arch").lowercase()
    val isWindows = osName.contains("win")

    val targetTriple =
      when {
        isWindows -> "x86_64-pc-windows-msvc"
        osName.contains("mac") && (osArch.contains("aarch64") || osArch.contains("arm")) -> "aarch64-apple-darwin"
        osName.contains("mac") -> "x86_64-apple-darwin"
        osArch.contains("aarch64") || osArch.contains("arm") -> "aarch64-unknown-linux-gnu"
        else -> "x86_64-unknown-linux-gnu"
      }

    val ext = if (isWindows) ".exe" else ""
    val sidecarBinaryName = "${metadata.sidecarName}-$targetTriple$ext"

    // Rename main native executable with target triple
    from(serviceNativeOutputDir) {
      include("${metadata.serviceDir}$ext", "${metadata.name}*$ext")
      rename { sidecarBinaryName }
    }

    // Copy companion native runtime libraries and auxiliary files as-is
    from(serviceNativeOutputDir) {
      exclude("${metadata.serviceDir}$ext", "${metadata.name}*$ext")
    }

    into(tauriBinariesDir)
  }

// Builds the standalone Tauri desktop executable bundling the native API sidecar without an installer
tasks.register<Exec>("tauriPackage") {
  group = "build"
  description = "Builds standalone Tauri executable with the native API sidecar (no installer)."

  dependsOn(syncProjectMetadataTaskName, clientBuildTask, tauriPrepareSidecarTask)

  workingDir = tauriDir
  commandLine("cargo", "tauri", "build", "--no-bundle")
}
