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
}

includeBuild("gradle")

(JsonSlurper().parse(file("project.json")) as Map<*, *>).let { meta ->
  val displayName = meta["displayName"] as String
  val serviceDir = meta["serviceDir"] as String

  rootProject.name = displayName
  include(serviceDir)
}
