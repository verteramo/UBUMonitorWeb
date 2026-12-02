/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import org.springframework.boot.gradle.tasks.run.BootRun

plugins {
  alias(libs.plugins.kotlin.jvm)
  alias(libs.plugins.kotlin.jpa)
  alias(libs.plugins.kotlin.spring)
  alias(libs.plugins.spring.boot)
  alias(libs.plugins.spring.dependencyManagement)
  alias(libs.plugins.graalvm.native)
  war
}

java {
  toolchain {
    languageVersion.set(JavaLanguageVersion.of(25))
  }
}

repositories {
  mavenCentral()
}

dependencies {
  implementation(libs.kotlin.reflect)
  implementation(libs.spring.boot.starter.web)
  implementation(libs.spring.boot.starter.webmvc)
  implementation(libs.spring.boot.starter.security)
  implementation(libs.spring.boot.starter.actuator)
  implementation(libs.spring.boot.starter.data.jpa)

  implementation(libs.jackson.module.kotlin)
  implementation(libs.jackson.dataformat.csv)
  implementation(libs.jackson.dataformat.xml)
  implementation(libs.jackson.dataformat.yaml)
  implementation(libs.woodstox.core)
  implementation(libs.springdoc.openapi)
  implementation(libs.kotlin.logging)
  implementation(libs.jsoup)
  implementation(libs.httpclient5)

  implementation(libs.h2)

  implementation(libs.spring.boot.starter.cache)
  implementation(libs.caffeine)

  implementation(libs.commonmark)
  implementation(libs.commonmark.ext.gfm.tables)
  implementation(libs.commonmark.ext.autolink)

  providedRuntime(libs.spring.boot.starter.tomcat.runtime)
  testImplementation(libs.kotlin.test.junit5)
  testImplementation(libs.spring.security.test)
  testImplementation(libs.spring.boot.starter.webmvc.test)
  testImplementation(libs.spring.boot.starter.test)
  developmentOnly(libs.spring.boot.devtools)
  testRuntimeOnly(libs.junit.platform.launcher)
  testImplementation(kotlin("test"))
}

kotlin {
  compilerOptions {
    freeCompilerArgs.set(listOf("-Xjsr305=strict", "-Xannotation-default-target=param-property"))
  }
}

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

tasks.withType<Test>().configureEach {
  useJUnitPlatform()
}

tasks.named<BootRun>("bootRun") {
  args("--spring.profiles.active=dev")
}
