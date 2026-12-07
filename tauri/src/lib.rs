/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Core Tauri application runtime, deep-link routing, and backend sidecar lifecycle management.

use serde::Deserialize;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_shell::{
  ShellExt,
  process::{CommandChild, CommandEvent},
};

/// Shared project configuration embedded from root `project.json`.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppMetadata {
  name: String,
  desktop_scheme: String,
  service_dir: String,
  callback_event: String,
}

impl AppMetadata {
  fn sidecar_name(&self) -> String {
    format!("{}-{}", self.name, self.service_dir)
  }

  fn desktop_scheme(&self) -> &str {
    &self.desktop_scheme
  }
}

/// Raw JSON content of the shared root project metadata file.
const PROJECT_JSON: &str = include_str!("../../project.json");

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

/// Restores and focuses the main application window safely on the UI thread,
/// and forwards valid deep-link callback URLs to the frontend.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
/// * `raw_url` - Incoming candidate URI string.
/// * `expected_prefix` - Required custom scheme prefix (e.g., `"ubumonitorweb://"`).
/// * `callback_event` - Frontend event channel name used to deliver the URI.
fn dispatch_deep_link(
  app: &AppHandle,
  raw_url: String,
  expected_prefix: &str,
  callback_event: &str,
) {
  if !raw_url.starts_with(expected_prefix) {
    return;
  }

  let focus_handle = app.clone();
  let _ = app.run_on_main_thread(move || {
    if let Some(window) = focus_handle.get_webview_window("main") {
      let _ = window.show();
      let _ = window.unminimize();
      let _ = window.set_focus();
    }
  });

  let _ = app.emit(callback_event, raw_url);
}

/// Initializes and runs the Tauri application lifecycle.
///
/// # Panics
///
/// Panics if root `project.json` is invalid or the Tauri context fails to build.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let app_meta: AppMetadata =
    serde_json::from_str(PROJECT_JSON).expect("Failed to parse root project.json");

  let mut builder = tauri::Builder::default();

  let scheme_prefix = format!("{}://", app_meta.desktop_scheme());
  let callback_event_single = app_meta.callback_event.clone();
  let callback_event_deep_link = app_meta.callback_event.clone();
  let scheme_prefix_single = scheme_prefix.clone();
  let scheme_prefix_deep_link = scheme_prefix;
  let sidecar_name = app_meta.sidecar_name();

  #[cfg(desktop)]
  {
    builder = builder.plugin(tauri_plugin_single_instance::init(
      move |app, argv, _cwd| {
        if let Some(url) = argv
          .iter()
          .find(|arg| arg.starts_with(&scheme_prefix_single))
        {
          dispatch_deep_link(
            app,
            url.clone(),
            &scheme_prefix_single,
            &callback_event_single,
          );
        } else {
          let focus_handle = app.clone();
          let _ = app.run_on_main_thread(move || {
            if let Some(window) = focus_handle.get_webview_window("main") {
              let _ = window.show();
              let _ = window.unminimize();
              let _ = window.set_focus();
            }
          });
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
        if let Err(err) = app.deep_link().register_all() {
          log::warn!("Failed to register deep-link schemes: {err}");
        }

        let handle = app.handle().clone();
        app.deep_link().on_open_url(move |event| {
          if let Some(url) = event.urls().first() {
            dispatch_deep_link(
              &handle,
              url.to_string(),
              &scheme_prefix_deep_link,
              &callback_event_deep_link,
            );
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
