/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Core Tauri application runtime, deep-link routing, and backend sidecar lifecycle management.

use serde::Deserialize;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_shell::{
  ShellExt,
  process::{CommandChild, CommandEvent},
};

/// Shared project configuration embedded from `src/metadata.json`.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppMetadata {
  sidecar_name: String,
  desktop_scheme: String,
  callback_event: String,
}

/// Raw JSON content of the shared project metadata file.
const METADATA_JSON: &str = include_str!("metadata.json");

/// Default local port used by the Spring Boot API during debug builds.
const DEV_API_PORT: u16 = 8080;

/// Thread-safe state storing the bound API HTTP port and spawned sidecar process.
struct BackendState {
  port: Arc<Mutex<Option<u16>>>,
  child: Mutex<Option<CommandChild>>,
}

/// Returns the local TCP port assigned to the embedded Spring Boot server.
///
/// # Arguments
///
/// * `state` - Managed [`BackendState`] holding the detected port.
#[tauri::command]
fn get_api_port(state: State<'_, BackendState>) -> Option<u16> {
  *state.port.lock().unwrap()
}

/// Extracts the dynamically bound HTTP port from Tomcat's startup log line.
///
/// # Arguments
///
/// * `line` - A stdout or stderr log line emitted by the backend sidecar.
///
/// # Returns
///
/// * `Some(u16)` if the `"Tomcat started on port "` marker and a valid port were found.
/// * `None` otherwise.
fn extract_tomcat_port(line: &str) -> Option<u16> {
  let marker = "Tomcat started on port ";
  let idx = line.find(marker)?;
  let rest = &line[idx + marker.len()..];
  let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
  digits.parse().ok()
}

/// Terminates the backend sidecar process if it is currently active.
///
/// # Arguments
///
/// * `child_mutex` - Mutex guarding the active [`CommandChild`] handle.
fn kill_sidecar(child_mutex: &Mutex<Option<CommandChild>>) {
  if let Ok(mut guard) = child_mutex.lock() {
    if let Some(child) = guard.take() {
      let _ = child.kill();
    }
  }
}

/// Initializes and runs the Tauri application lifecycle.
///
/// # Panics
///
/// Panics if `src/metadata.json` is invalid or the Tauri context fails to build.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let app_meta: AppMetadata =
    serde_json::from_str(METADATA_JSON).expect("Failed to parse src/metadata.json");

  let mut builder = tauri::Builder::default();

  let callback_event_single = app_meta.callback_event.clone();
  let callback_event_deep_link = app_meta.callback_event.clone();
  let desktop_scheme = app_meta.desktop_scheme.clone();
  let sidecar_name = app_meta.sidecar_name.clone();

  #[cfg(desktop)]
  {
    builder = builder.plugin(tauri_plugin_single_instance::init(
      move |app, argv, _cwd| {
        if let Some(window) = app.get_webview_window("main") {
          let _ = window.unminimize();
          let _ = window.set_focus();
        }
        if let Some(url) = argv.get(1) {
          let _ = app.emit(&callback_event_single, url.clone());
        }
      },
    ));
  }

  builder
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_shell::init())
    .manage(BackendState {
      port: Arc::new(Mutex::new(None)),
      child: Mutex::new(None),
    })
    .invoke_handler(tauri::generate_handler![get_api_port])
    .on_window_event(|window, event| {
      if let WindowEvent::CloseRequested { .. } = event {
        if window.label() == "main" {
          kill_sidecar(&window.state::<BackendState>().child);
        }
      }
    })
    .setup(move |app| {
      #[cfg(desktop)]
      {
        let _ = app.deep_link().register(&desktop_scheme);

        let handle = app.handle().clone();
        app.deep_link().on_open_url(move |event| {
          if let Some(url) = event.urls().first() {
            if let Some(window) = handle.get_webview_window("main") {
              let _ = window.unminimize();
              let _ = window.set_focus();
            }
            let _ = handle.emit(&callback_event_deep_link, url.to_string());
          }
        });
      }

      let state = app.state::<BackendState>();

      if cfg!(debug_assertions) {
        *state.port.lock().unwrap() = Some(DEV_API_PORT);
        return Ok(());
      }

      let sidecar_cmd = app
        .shell()
        .sidecar(&sidecar_name)?
        .args(["--server.port=0"]);

      let (mut rx, child) = sidecar_cmd.spawn()?;
      *state.child.lock().unwrap() = Some(child);

      let port_target = Arc::clone(&state.port);
      tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
          let bytes = match event {
            CommandEvent::Stdout(b) | CommandEvent::Stderr(b) => Some(b),
            _ => None,
          };

          if let Some(bytes) = bytes {
            let line = String::from_utf8_lossy(&bytes);
            if let Some(detected_port) = extract_tomcat_port(&line) {
              *port_target.lock().unwrap() = Some(detected_port);
            }
          }
        }
      });

      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app_handle, event| {
      if let RunEvent::Exit = event {
        kill_sidecar(&app_handle.state::<BackendState>().child);
      }
    });
}
