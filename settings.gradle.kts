/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import groovy.json.JsonSlurper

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

@Suppress("UNCHECKED_CAST")
val meta = JsonSlurper().parse(file("project.json")) as Map<String, Any>
val displayName: String by meta
val serviceDir: String by meta

rootProject.name = displayName
include(serviceDir)
