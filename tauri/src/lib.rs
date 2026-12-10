/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Core Tauri application runtime, deep-link routing, and backend sidecar lifecycle management.

use serde::Deserialize;
use std::{
  collections::VecDeque,
  sync::{Arc, Mutex},
};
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
  callback_scheme: String,
  service_dir: String,
  callback_event: String,
}

impl AppMetadata {
  fn sidecar_name(&self) -> String {
    format!("{}-{}", self.name, self.service_dir)
  }

  fn callback_scheme(&self) -> &str {
    &self.callback_scheme
  }
}

/// Raw JSON content of the shared root project metadata file.
const PROJECT_JSON: &str = include_str!("../../project.json");

/// Default local port used by the Spring Boot API during debug builds.
const DEV_API_PORT: u16 = 8080;

/// Maximum number of recent sidecar log lines retained for startup failure diagnostics.
const MAX_DIAGNOSTIC_LINES: usize = 25;

/// Thread-safe state storing the bound API HTTP port and spawned sidecar process.
struct BackendState {
  port: Arc<Mutex<Option<u16>>>,
  child: Mutex<Option<CommandChild>>,
}

/// Logs a fatal startup error to `stderr` and displays a native OS error dialog in release builds.
///
/// # Arguments
///
/// * `title` - Dialog caption and log category prefix.
/// * `message` - Detailed error description shown to the user.
fn report_fatal_error(title: &str, message: &str) {
  eprintln!("[{title}] {message}");

  #[cfg(all(not(debug_assertions), target_os = "windows"))]
  {
    use std::{ffi::OsStr, iter::once, os::windows::ffi::OsStrExt};

    #[link(name = "user32")]
    unsafe extern "system" {
      fn MessageBoxW(
        hwnd: *mut std::ffi::c_void,
        text: *const u16,
        caption: *const u16,
        utype: u32,
      ) -> i32;
    }

    const MB_ICONERROR: u32 = 0x0000_0010;
    const MB_OK: u32 = 0x0000_0000;

    let text_wide: Vec<u16> = OsStr::new(message).encode_wide().chain(once(0)).collect();
    let title_wide: Vec<u16> = OsStr::new(title).encode_wide().chain(once(0)).collect();

    unsafe {
      MessageBoxW(
        std::ptr::null_mut(),
        text_wide.as_ptr(),
        title_wide.as_ptr(),
        MB_OK | MB_ICONERROR,
      );
    }
  }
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
  std::panic::set_hook(Box::new(|info| {
    report_fatal_error("UBUMonitorWeb - Startup Error", &info.to_string());
  }));

  let app_meta: AppMetadata =
    serde_json::from_str(PROJECT_JSON).expect("Failed to parse root project.json");

  let mut builder = tauri::Builder::default();

  let scheme_prefix = format!("{}://", app_meta.callback_scheme());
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

      let sidecar_cmd = match app.shell().sidecar(&sidecar_name) {
        Ok(cmd) => cmd.args(["--server.port=0"]),
        Err(err) => {
          report_fatal_error(
            "UBUMonitorWeb - Backend Error",
            &format!("Failed to locate backend sidecar '{sidecar_name}': {err}"),
          );
          return Err(err.into());
        }
      };

      let (mut rx, child) = match sidecar_cmd.spawn() {
        Ok(spawned) => spawned,
        Err(err) => {
          report_fatal_error(
            "UBUMonitorWeb - Backend Error",
            &format!("Failed to start backend sidecar '{sidecar_name}': {err}"),
          );
          return Err(err.into());
        }
      };

      *state.child.lock().unwrap() = Some(child);

      let port_target = Arc::clone(&state.port);
      let sidecar_label = sidecar_name.clone();
      tauri::async_runtime::spawn(async move {
        let mut recent_logs = VecDeque::with_capacity(MAX_DIAGNOSTIC_LINES);

        while let Some(event) = rx.recv().await {
          match event {
            CommandEvent::Stdout(bytes) | CommandEvent::Stderr(bytes) => {
              let line = String::from_utf8_lossy(&bytes);
              if let Some(detected_port) = extract_tomcat_port(&line) {
                *port_target.lock().unwrap() = Some(detected_port);
              }
              if recent_logs.len() == MAX_DIAGNOSTIC_LINES {
                recent_logs.pop_front();
              }
              recent_logs.push_back(line.trim_end().to_owned());
            }
            CommandEvent::Error(err) => {
              report_fatal_error(
                "UBUMonitorWeb - Backend Error",
                &format!("Backend sidecar '{sidecar_label}' encountered an I/O error: {err}"),
              );
            }
            CommandEvent::Terminated(payload) => {
              if port_target.lock().unwrap().is_none() {
                let tail = recent_logs.into_iter().collect::<Vec<_>>().join("\n");
                report_fatal_error(
                  "UBUMonitorWeb - Backend Terminated",
                  &format!(
                    "Backend sidecar '{sidecar_label}' exited prematurely (code: {:?}, signal: {:?}).\n\nRecent output:\n{tail}",
                    payload.code, payload.signal
                  ),
                );
              }
              break;
            }
            _ => {}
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
