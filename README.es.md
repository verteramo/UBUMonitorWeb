<img alt="UBUMonitorWeb" height="128" src="client/public/assets/img/logo.png" />

## Aplicación web para analítica del aprendizaje sobre registros de Moodle

[EN](README.md) | **ES**

[![GitHub release](https://img.shields.io/github/v/release/verteramo/UBUMonitorWeb.svg)](https://github.com/verteramo/UBUMonitorWeb/releases/)
[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=verteramo_UBUMonitorWeb&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=verteramo_UBUMonitorWeb)
[![Lines of code](https://sonarcloud.io/api/project_badges/measure?project=verteramo_UBUMonitorWeb&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=verteramo_UBUMonitorWeb)
[![License: MIT](https://img.shields.io/github/license/verteramo/UBUMonitorWeb)](https://github.com/verteramo/UBUMonitorWeb/blob/main/LICENSE)

## UBUGrades/UBUMonitor
La versión de escritorio de UBUMonitor (inicialmente UBUGrades) ha contado con los siguientes colaboradores desde noviembre de 2017 hasta la actualidad:
- [Claudia Inés Martínez Herrero](https://github.com/claumartinezh/TFG_UBUGrades)
- [Félix Nogal Santamaría](https://github.com/claumartinezh/TFG_UBUGrades)
- [Raúl Marticorena Sánchez](https://github.com/rmartico/UBUGrades)
- [Yi Pen Ji](https://github.com/yjx0003/UBUMonitor)
- [Xing Long Ji](https://github.com/xjx1001/UBUMonitor)
- [Carlos López Nozal](https://github.com/clopezno/UBUMonitor)
- [Adrián (acqacq2000)](https://github.com/acqacq2000/UBUMonitor)
- [Ionut Catalin Marc](https://github.com/CatalinMarc/UBUMonitor)

La aplicación continúa recibiendo actualizaciones importantes, como el soporte de autenticación SSO, entre otras.

UBUMonitorWeb tiene como objetivo llevar estas capacidades analíticas al entorno web. Su propuesta es:

> La aplicación UBUMonitor se conecta a servidores Moodle para extraer y visualizar datos.
>
> De entre todas las funcionalidades incluidas en UBUMonitor,
> esta primera fase se centra exclusivamente en la importación y visualización de datos de Moodle relacionados con:
> - cursos,
> - participantes,
> - actividades/recursos y,
> - principalmente, registros (*logs*).
>
> Se requiere un diseño modular que permita ampliar el desarrollo actual en futuros proyectos.
>
> Debido a los requisitos de protección de datos, la aplicación web se desplegará de forma similar a la versión de escritorio actual, mediante un único archivo comprimido o autoejecutable con acceso local por parte del usuario.

La pila tecnológica final está compuesta por Spring Boot (Kotlin DSL), Angular y Tauri.

## Trabajos teóricos relacionados
- [UBUMonitor: Desktop application for visual e-learning student clustering with Moodle](https://doi.org/10.1016/J.SOFTX.2024.101727)
- [Activity and Dropout Tracking in Moodle Using UBUMonitor Application](https://doi.org/10.1109/RITA.2022.3191279)
- [UBUMonitor: An Open-Source Desktop Application for Visual E-Learning Analysis with Moodle](https://doi.org/10.3390/ELECTRONICS11060954)
- [Monitoring of Student Learning in Learning Management Systems: An Application of Educational Data Mining Techniques](https://doi.org/10.3390/APP11062677)

## Uso de UBUMonitorWeb (Formato WAR)

### 1. Requisitos

- **Java 25** instalado (`java -version`).

### 2. Ejecución de la aplicación

Abre una terminal en la carpeta donde descargaste el archivo `.war` y ejecuta:

```bash
java -jar ubumonitorweb-<version>.war
```

*(Si el puerto `8080` ya está en uso, añade `--server.port=8081`)*.

### 3. Abrir e instalar la PWA (Obligatorio para SSO)

1. Accede a **`http://localhost:8080`** desde tu navegador.
2. Instala la aplicación desde el menú del navegador (o mediante el icono **Instalar** en la barra de direcciones):
   - **Microsoft Edge:** `Menú` > `Más herramientas` > `Aplicaciones` > `Instalar este sitio como una aplicación`
   - **Google Chrome:** `Menú` > `Enviar, guardar y compartir` > `Instalar página como aplicación...`

> **Importante:** Instalar la PWA es obligatorio para iniciar sesión mediante **SSO**, ya que permite al navegador capturar la redirección de autenticación (`web+umw://`) desde Moodle.

Para desinstalar la PWA posteriormente:
- **Microsoft Edge:** `Menú` > `Más herramientas` > `Aplicaciones` > `Ver aplicaciones` > `Más opciones (UBUMonitorWeb)` > `Desinstalar`
- **Google Chrome:** `Barra de título de la aplicación` > `Desinstalar`

### 4. Comenzar a usar la aplicación

1. Abre **UBUMonitorWeb** desde el acceso directo de la PWA instalada.
2. Introduce la URL de tu plataforma Moodle (por ejemplo, `https://ubuvirtual.ubu.es`) e inicia sesión.
3. Selecciona un curso para visualizar sus datos y gráficos.

## Compilación y empaquetado (Gradle)

```shell
# Sincronizar los metadatos del proyecto entre el cliente Angular y Tauri
./gradlew syncProjectMetadata

# Generar el WAR de Spring Boot con el frontend Angular embebido (salida: api/build/libs)
./gradlew serviceWarBuild

# Generar el ejecutable nativo GraalVM con el frontend Angular embebido (salida: api/build/native/nativeCompile)
./gradlew serviceNativeBuild

# Generar el ejecutable de escritorio Tauri independiente con el sidecar nativo de la API (salida: tauri/target/release)
./gradlew tauriBuild

# Ejecutar la batería de pruebas del backend
./gradlew test

# Verificar el estilo de código Kotlin en los scripts de compilación de Gradle
./gradlew ktlintCheck

# Limpiar todos los artefactos generados (API, Angular, Tauri y binarios sidecar)
./gradlew clean
```

## Dependencias y licencias

| Tecnología | Licencia |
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
| **Escritorio** | |
| <img src="https://cdn.simpleicons.org/tauri/24C8D8" width="16" height="16" alt="" /> [Tauri](https://v2.tauri.app/) & Plugins | Apache-2.0 OR MIT |
| <img src="https://cdn.simpleicons.org/rust/000000" width="16" height="16" alt="" /> [Rust](https://www.rust-lang.org/) & [Serde](https://serde.rs/) | Apache-2.0 OR MIT |
| **Compilación y Calidad** | |
| <img src="https://cdn.simpleicons.org/gradle/02303A" width="16" height="16" alt="" /> [Gradle](https://gradle.org/) | Apache-2.0 |
| <img src="https://cdn.simpleicons.org/kotlin/7F52FF" width="16" height="16" alt="" /> [ktlint](https://pinterest.github.io/ktlint/) | MIT |

## Autor
- Marcelo Verteramo Pérsico

## Tutor
- Raúl Marticorena Sánchez

## Licencia
Este proyecto está bajo la licencia MIT - consulta el archivo [LICENSE](LICENSE) para más detalles.
