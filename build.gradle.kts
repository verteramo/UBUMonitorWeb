/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

plugins {
  alias(libs.plugins.ktlint)
  id("metadata")
  id("building")
}

repositories {
  mavenCentral()
}

allprojects {
  group = metadata.group
  version = metadata.version
}
