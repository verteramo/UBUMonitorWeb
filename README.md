<img alt="UBUMonitorWeb" height="128" src="client/public/assets/img/logo.png" />

## Web application for learning analytics on Moodle logs

**English** | [Español](README.es.md)

[![GitHub release](https://img.shields.io/github/v/release/verteramo/UBUMonitorWeb.svg)](https://github.com/verteramo/UBUMonitorWeb/releases/)
[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=verteramo_UBUMonitorWeb&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=verteramo_UBUMonitorWeb)
[![Lines of code](https://sonarcloud.io/api/project_badges/measure?project=verteramo_UBUMonitorWeb&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=verteramo_UBUMonitorWeb)

## UBUGrades/UBUMonitor
The desktop version of UBUMonitor (initially UBUGrades) has had the following contributors from November 2017 to the present:
- [Claudia Inés Martínez Herrero](https://github.com/claumartinezh/TFG_UBUGrades)
- [Félix Nogal Santamaría](https://github.com/claumartinezh/TFG_UBUGrades)
- [Raúl Marticorena Sánchez](https://github.com/rmartico/UBUGrades)
- [Yi Pen Ji](https://github.com/yjx0003/UBUMonitor)
- [Xing Long Ji](https://github.com/xjx1001/UBUMonitor)
- [Carlos López Nozal](https://github.com/clopezno/UBUMonitor)
- [Adrián (acqacq2000)](https://github.com/acqacq2000/UBUMonitor)
- [Ionut Catalin Marc](https://github.com/CatalinMarc/UBUMonitor)

The application continues to receive major updates, such as SSO authentication support, among others.

UBUMonitorWeb aims to bring these analytical capabilities to the web environment. Its proposal is:

> The UBUMonitor application connects to Moodle servers to extract and visualize data.
>
> Among all the features included in UBUMonitor,
> this first phase focuses exclusively on importing and visualizing Moodle data related to:
> - courses,
> - participants,
> - activities/resources, and
> - primarily, logs.
>
> A modular design is required to allow extensions of the current development in future projects.
>
> Due to data protection requirements, the web application will be deployed similarly to the current desktop deployment, using a single compressed or self-extracting file with local user access.

The final technology stack consists of Spring Boot (Kotlin DSL), Angular, and Tauri.

## Related theoretical work
- [UBUMonitor: Desktop application for visual e-learning student clustering with Moodle](https://doi.org/10.1016/J.SOFTX.2024.101727)
- [Activity and Dropout Tracking in Moodle Using UBUMonitor Application](https://doi.org/10.1109/RITA.2022.3191279)
- [UBUMonitor: An Open-Source Desktop Application for Visual E-Learning Analysis with Moodle](https://doi.org/10.3390/ELECTRONICS11060954)
- [Monitoring of Student Learning in Learning Management Systems: An Application of Educational Data Mining Techniques](https://doi.org/10.3390/APP11062677)

## Using UBUMonitorWeb (WAR Format)

### 1. Requirements

- **Java 25** installed (`java -version`).

### 2. Running application

Open a terminal in the folder where you downloaded the `.war` file and run:

```bash
java -jar ubumonitorweb-<version>.war
```

*(If port `8080` is already in use, append `--server.port=8081`)*.

### 3. Open and install the PWA (Required for SSO)

1. Go to **`http://localhost:8080`** in your browser.
2. Install the application using your browser's menu (or the **Install** icon in the address bar):
   - **Microsoft Edge:** `Menu` > `More tools` > `Apps` > `Install this site as an app`
   - **Google Chrome:** `Menu` > `Cast, save and share` > `Install page as app...`

> **Important:** Installing the PWA is mandatory to log in via **SSO**, as it allows the browser to capture the authentication redirect (`web+umw://`) from Moodle.

To uninstall the PWA later:
- **Microsoft Edge:** `Menu` > `More tools` > `Apps` > `View apps` > `More options (UBUMonitorWeb)` > `Uninstall`
- **Google Chrome:** `App title bar` > `Uninstall`

### 4. Start using the application

1. Open **UBUMonitorWeb** from the installed PWA shortcut.
2. Enter the URL of your Moodle platform (for example, `https://ubuvirtual.ubu.es`) and log in.
3. Select a course to view its data and charts.

## Build & packaging (Gradle)

```shell
# Synchronize project metadata across Angular client and Tauri
./gradlew syncProjectMetadata

# Build Spring Boot WAR with embedded Angular frontend (output: api/build/libs)
./gradlew serviceWarBuild

# Build GraalVM native executable with embedded Angular frontend (output: api/build/native/nativeCompile)
./gradlew serviceNativeBuild

# Build standalone Tauri desktop executable bundling the native API sidecar (output: tauri/target/release)
./gradlew tauriBuild

# Run backend test suite
./gradlew test

# Verify Kotlin code style across Gradle build scripts
./gradlew ktlintCheck

# Clean all generated artifacts (API, Angular, Tauri, and sidecar binaries)
./gradlew clean
```

## Dependencies & licenses

| Technology | License |
| :--- | :--- |
| **Backend** | |
| <img src="https://cdn.simpleicons.org/kotlin/7F52FF" width="16" height="16" alt="" /> [Kotlin](https://kotlinlang.org/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/springboot/6DB33F" width="16" height="16" alt="" /> [Spring Boot](https://spring.io/projects/spring-boot) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/hibernate/59666C" width="16" height="16" alt="" /> [Hibernate ORM](https://hibernate.org/orm/) | LGPL-2.1-or-later |
| <img src="https://cdn.simpleicons.org/openjdk/437291" width="16" height="16" alt="" /> [H2 Database](https://www.h2database.com/) | MPL-2.0 OR EPL-1.0 |
| <img src="https://cdn.simpleicons.org/json/000000" width="16" height="16" alt="" /> [Jackson](https://github.com/FasterXML/jackson) & [Woodstox](https://github.com/FasterXML/woodstox) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/swagger/85EA2D" width="16" height="16" alt="" /> [SpringDoc OpenAPI](https://springdoc.org/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/apache/D22128" width="16" height="16" alt="" /> [Apache HttpClient 5](https://hc.apache.org/httpcomponents-client-5.4.x/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/html5/E34F26" width="16" height="16" alt="" /> [jsoup](https://jsoup.org/) | MIT |
| <img src="https://cdn.simpleicons.org/markdown/000000" width="16" height="16" alt="" /> [CommonMark](https://github.com/commonmark/commonmark-java) | BSD-2-Clause |
| <img src="https://cdn.simpleicons.org/openjdk/F89820" width="16" height="16" alt="" /> [GraalVM Native Image](https://www.graalvm.org/) | GPL-2.0-with-classpath-exception |
| **Frontend** | |
| <img src="https://cdn.simpleicons.org/typescript/3178C6" width="16" height="16" alt="" /> [TypeScript](https://www.typescriptlang.org/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/angular/DD0031" width="16" height="16" alt="" /> [Angular](https://angular.dev/) | MIT |
| <img src="https://cdn.simpleicons.org/materialdesign/757575" width="16" height="16" alt="" /> [Angular Material](https://material.angular.io/) & [CDK](https://material.angular.io/cdk) | MIT |
| <img src="https://cdn.simpleicons.org/ngrx/BA2BD2" width="16" height="16" alt="" /> [NgRx Signals](https://ngrx.io/guide/signals) | MIT |
| <img src="https://cdn.simpleicons.org/reactivex/B7178C" width="16" height="16" alt="" /> [RxJS](https://rxjs.dev/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/apacheecharts/AA344D" width="16" height="16" alt="" /> [Apache ECharts](https://echarts.apache.org/) & [ngx-echarts](https://github.com/xieziyu/ngx-echarts) | Apache-2.0 / MIT |
| <img src="https://cdn.simpleicons.org/javascript/F7DF1E" width="16" height="16" alt="" /> [simple-statistics](https://simple-statistics.github.io/) | ISC |
| **Desktop** | |
| <img src="https://cdn.simpleicons.org/tauri/24C8D8" width="16" height="16" alt="" /> [Tauri](https://v2.tauri.app/) & Plugins | Apache-2.0 OR MIT |
| <img src="https://cdn.simpleicons.org/rust/000000" width="16" height="16" alt="" /> [Rust](https://www.rust-lang.org/) & [Serde](https://serde.rs/) | Apache-2.0 OR MIT |
| **Build & Quality** | |
| <img src="https://cdn.simpleicons.org/gradle/02303A" width="16" height="16" alt="" /> [Gradle](https://gradle.org/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/kotlin/7F52FF" width="16" height="16" alt="" /> [ktlint](https://pinterest.github.io/ktlint/) | MIT |

## Author
- Marcelo Verteramo Pérsico

## Tutor
- Raúl Marticorena Sánchez

## License
This project is licensed under the MIT license - see the [LICENSE](LICENSE) file for details.
