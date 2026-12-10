/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import com.github.gradle.node.npm.task.NpmTask
import org.gradle.internal.os.OperatingSystem

/* *****************************************************************************
 * Plugins
 * *****************************************************************************/
plugins {
  base
  id("com.github.node-gradle.node")
}

/* *****************************************************************************
 * Properties & Directories
 *****************************************************************************/
val projectMeta = metadata
val serviceProject = project(projectMeta.serviceDir)

// Client paths
val clientDir = layout.projectDirectory.dir(projectMeta.clientDir)
val clientDistDir = clientDir.dir("dist").asFile
val clientDistBrowserDir = clientDir.dir("dist/${projectMeta.name}/browser").asFile

// Service paths
val serviceNativeOutputDir = layout.projectDirectory.dir("${projectMeta.serviceDir}/build/native/nativeCompile")

// Tauri paths
val tauriDir = layout.projectDirectory.dir(projectMeta.tauriDir)
val tauriBinariesDir = layout.projectDirectory.dir("${projectMeta.tauriDir}/binaries")
val tauriTargetDir = layout.projectDirectory.dir("${projectMeta.tauriDir}/target")

// Target platform triple & executable extension for sidecar packaging
val targetPlatform: Pair<String, String> =
  run {
    val os = OperatingSystem.current()
    val arch =
      System.getProperty("os.arch").lowercase().let {
        mapOf(
          "amd64" to "x86_64",
          "arm64" to "aarch64",
        )[it] ?: it
      }

    when {
      os.isLinux -> "$arch-unknown-linux-gnu" to ""
      os.isMacOsX -> "$arch-apple-darwin" to ""
      os.isWindows -> "$arch-pc-windows-msvc" to ".exe"
      else -> error("Unsupported os: '$os'; arch: '$arch'.")
    }
  }

/* *****************************************************************************
 * Plugins Configuration
 *****************************************************************************/
node {
  download = false
  nodeProjectDir = clientDir
}

/* *****************************************************************************
 * Client Tasks
 *****************************************************************************/

// Ensures npmInstall runs after metadata synchronization and caches node_modules
tasks.named("npmInstall") {
  dependsOn("syncProjectMetadata")

  inputs.files(
    clientDir.file("package.json"),
    clientDir.file("package-lock.json"),
  )
  outputs.dir(clientDir.dir("node_modules"))
}

// Builds the Angular production bundle only when client sources or build configs change
val buildClient =
  tasks.register<NpmTask>("buildClient") {
    group = "build"
    description = "Builds the Angular client production bundle."

    dependsOn("npmInstall")
    npmCommand = listOf("run", "build")

    inputs.files(
      clientDir.file("angular.json"),
      clientDir.file("package.json"),
      clientDir.file("package-lock.json"),
      clientDir.file("tsconfig.json"),
      clientDir.file("tsconfig.app.json"),
      fileTree(clientDir.dir("src")),
      fileTree(clientDir.dir("public")),
    )
    outputs.dir(clientDistBrowserDir)
  }

/* *****************************************************************************
 * Service Tasks
 *****************************************************************************/
val shouldEmbedClient =
  gradle.startParameter.taskNames.any {
    it.endsWith("buildServiceWar") || it.endsWith("buildServiceNative") || it.endsWith("buildApp")
  }

if (shouldEmbedClient) {
  serviceProject.tasks.withType<ProcessResources>().matching { it.name == "processResources" }.configureEach {
    dependsOn(buildClient)
    from(clientDistBrowserDir) {
      into("static")
    }
  }
}

// Builds the Spring Boot WAR with the compiled Angular frontend embedded
val buildServiceWar =
  tasks.register("buildServiceWar") {
    group = "build"
    description = "Builds the service WAR with the Angular client embedded."

    dependsOn(buildClient, serviceProject.tasks.matching { it.name == "bootWar" })
  }

// Compiles the GraalVM native executable with the compiled Angular frontend embedded
val buildServiceNative =
  tasks.register("buildServiceNative") {
    group = "build"
    description = "Builds the service native executable with the Angular client embedded."

    dependsOn(buildClient, serviceProject.tasks.matching { it.name == "nativeCompile" })
  }

/* *****************************************************************************
 * App Tasks
 *****************************************************************************/

// Synchronizes the compiled native service binary into Tauri's externalBin directory
val prepareTauriSidecar =
  tasks.register<Sync>("prepareTauriSidecar") {
    group = "build"
    description = "Copies the native service executable into Tauri's binaries directory with target triple."

    dependsOn(buildServiceNative)

    val (triple, ext) = targetPlatform
    val serviceName = projectMeta.serviceDir
    val appName = projectMeta.name
    val binaryName = "$serviceName$ext"
    val sidecarName = "$appName-$serviceName-$triple$ext"

    from(serviceNativeOutputDir) {
      include(binaryName)
      rename { sidecarName }
    }
    into(tauriBinariesDir)
  }

// Builds the standalone Tauri app executable bundling the native service sidecar without an installer
tasks.register<Exec>("buildApp") {
  group = "build"
  description = "Builds standalone Tauri app executable with the native service sidecar (no installer)."

  dependsOn(prepareTauriSidecar)

  val (_, ext) = targetPlatform
  val appName = projectMeta.name

  inputs.dir(tauriDir.dir("src"))
  inputs.dir(tauriDir.dir("capabilities"))
  inputs.dir(tauriDir.dir("icons"))
  inputs.dir(tauriBinariesDir)
  inputs.files(
    layout.projectDirectory.file("project.json"),
    tauriDir.file("Cargo.toml"),
    tauriDir.file("Cargo.lock"),
    tauriDir.file("tauri.conf.json"),
    tauriDir.file("build.rs"),
  )
  outputs.file(tauriTargetDir.dir("release").file("$appName$ext"))

  workingDir = tauriDir.asFile
  commandLine("cargo", "tauri", "build", "--no-bundle")
}

/* *****************************************************************************
 * Global Clean
 *****************************************************************************/

// Hooks service, client, and Tauri cleanup into the root clean task
tasks.named<Delete>("clean") {
  dependsOn(serviceProject.tasks.matching { it.name == "clean" })
  delete(clientDistDir, tauriBinariesDir, tauriTargetDir)
}
