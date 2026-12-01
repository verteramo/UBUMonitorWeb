/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import core.projectMetadata

plugins {
  alias(libs.plugins.ktlint)
  id("build.metadata")
  id("build.packaging")
}

repositories {
  mavenCentral()
}

// Enforce Kotlin style checks across root and included build scripts
ktlint {
  android.set(false)
  ignoreFailures.set(false)
}

val meta = projectMetadata()

allprojects {
  group = meta.group
  version = meta.version
}
