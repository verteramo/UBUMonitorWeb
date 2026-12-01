/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

pluginManagement {
  includeBuild("gradle")
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
  plugins {
    kotlin("plugin.jpa") version "2.3.21"
  }
}

val projectDisplayName = providers.gradleProperty("project.displayName").get()
val projectServiceDir = providers.gradleProperty("project.serviceDir").get()

rootProject.name = projectDisplayName
include(projectServiceDir)
