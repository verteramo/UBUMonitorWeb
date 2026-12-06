/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import org.springframework.boot.gradle.tasks.run.BootRun

/* *****************************************************************************
 * Plugins
 * *****************************************************************************/
plugins {
  // Language
  alias(libs.plugins.kotlin.jvm)
  alias(libs.plugins.kotlin.jpa)
  alias(libs.plugins.kotlin.spring)

  // Spring Boot
  alias(libs.plugins.spring.boot)
  alias(libs.plugins.spring.dependencyManagement)

  // Packaging
  war
  alias(libs.plugins.graalvm.native)
}

/* *****************************************************************************
 * Java
 * *****************************************************************************/
java {
  toolchain {
    languageVersion.set(JavaLanguageVersion.of(25))
  }
}

/* *****************************************************************************
 * Repositories
 * *****************************************************************************/
repositories {
  mavenCentral()
}

/* *****************************************************************************
 * Dependencies
 * *****************************************************************************/
dependencies {
  // Language
  implementation(libs.kotlin.reflect)

  // Spring Boot
  implementation(libs.spring.boot.starter.web)
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.security)
  implementation(libs.spring.boot.starter.actuator)
  implementation(libs.spring.boot.starter.aspectj)
  implementation(libs.spring.boot.starter.data.jpa)
  implementation(libs.spring.boot.starter.cache)
  providedRuntime(libs.spring.boot.starter.tomcat.runtime)

  // Logging
  implementation(libs.kotlin.logging)

  // Persistence
  implementation(libs.h2)

  // Caching
  implementation(libs.caffeine)

  // HTTP
  implementation(libs.httpclient5)

  // Serialization
  implementation(libs.jackson.module.kotlin)
  implementation(libs.jackson.dataformat.csv)
  implementation(libs.jackson.dataformat.xml)
  implementation(libs.jackson.dataformat.yaml)
  implementation(libs.woodstox.core)

  // Parsing
  implementation(libs.jsoup)
  implementation(libs.commonmark)
  implementation(libs.commonmark.ext.gfm.tables)
  implementation(libs.commonmark.ext.autolink)

  // Development
  developmentOnly(libs.spring.boot.devtools)
  developmentOnly(libs.springdoc.openapi)

  // Testing
  testImplementation(libs.kotlin.test.junit5)
  testImplementation(libs.spring.security.test)
  testImplementation(libs.spring.boot.starter.webmvc.test)
  testImplementation(libs.spring.boot.starter.test) { exclude(group = "org.mockito") }
  testImplementation(libs.mockk)
  testImplementation(libs.springmockk)
  testRuntimeOnly(libs.junit.platform.launcher)
}

/* *****************************************************************************
 * Kotlin
 * *****************************************************************************/
kotlin {
  sourceSets.main {
    kotlin.srcDir("../gradle/src/main/kotlin/shared")
  }

  compilerOptions {
    freeCompilerArgs.set(listOf("-Xjsr305=strict", "-Xannotation-default-target=param-property"))
  }
}

/* *****************************************************************************
 * Packaging
 * *****************************************************************************/
graalvmNative {
  binaries {
    named("main") {
      /*
       * Tune native-image resource usage for constrained CI environments (e.g., macOS runners with ~7.5 GB RAM):
       * - Limit concurrent threads to reduce peak memory consumption
       * - Cap JVM generator heap below host RAM limit
       * - Use G1GC to prevent Serial GC thrashing under memory pressure
       */
      buildArgs.addAll(
        "--parallelism=2",
        "-J-Xmx4600m",
        "-J-XX:+UseG1GC",
      )
    }
  }
}

/* *****************************************************************************
 * Tasks
 * *****************************************************************************/
tasks.named<ProcessResources>("processResources") {
  from(rootProject.file("project.json"))
}

tasks.withType<Test>().configureEach {
  useJUnitPlatform()
}

tasks.named<BootRun>("bootRun") {
  args("--spring.profiles.active=dev")
}
