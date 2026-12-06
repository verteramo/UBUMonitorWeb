/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

plugins {
  `kotlin-dsl`
}

repositories {
  mavenCentral()
}

dependencies {
  implementation("tools.jackson.module:jackson-module-kotlin:3.1.8")
  implementation("tools.jackson.dataformat:jackson-dataformat-toml:3.1.8")
}
