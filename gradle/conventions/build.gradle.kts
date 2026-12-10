/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

plugins {
  `kotlin-dsl`
}

dependencies {
  implementation(libs.build.shared)
  implementation(libs.build.jackson.module.kotlin)
  implementation(libs.build.jackson.dataformat.toml)
  implementation(libs.node.gradle.plugin)
}
