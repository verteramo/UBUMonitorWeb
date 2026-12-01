use serde::Deserialize;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, Manager, RunEvent, State};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_shell::{
  ShellExt,
  process::{CommandChild, CommandEvent},
};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppMetadata {
  sidecar_name: String,
  desktop_scheme: String,
  callback_event: String,
}

const METADATA_JSON: &str = include_str!("metadata.json");
const DEV_API_PORT: u16 = 8080;

struct BackendState {
  port: Arc<Mutex<Option<u16>>>,
  child: Arc<Mutex<Option<CommandChild>>>,
}

#[tauri::command]
fn get_api_port(state: State<'_, BackendState>) -> Option<u16> {
  *state.port.lock().unwrap()
}

fn extract_tomcat_port(line: &str) -> Option<u16> {
  let marker = "Tomcat started on port ";
  let idx = line.find(marker)?;
  let rest = &line[idx + marker.len()..];
  let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
  digits.parse().ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let app_meta: AppMetadata =
    serde_json::from_str(METADATA_JSON).expect("Failed to parse src/metadata.json");

  let port_state = Arc::new(Mutex::new(None));
  let child_state = Arc::new(Mutex::new(None));

  let port_setup = Arc::clone(&port_state);
  let child_setup = Arc::clone(&child_state);
  let child_exit = Arc::clone(&child_state);

  let mut builder = tauri::Builder::default();

  let callback_event_single = app_meta.callback_event.clone();
  let callback_event_deep_link = app_meta.callback_event.clone();
  let desktop_scheme = app_meta.desktop_scheme.clone();
  let sidecar_name = app_meta.sidecar_name.clone();

  #[cfg(desktop)]
  {
    builder = builder.plugin(tauri_plugin_single_instance::init(move |app, argv, _cwd| {
      if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
      }
      if let Some(url) = argv.get(1) {
        let _ = app.emit(&callback_event_single, url.clone());
      }
    }));
  }

  builder
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_shell::init())
    .manage(BackendState {
      port: port_state,
      child: child_state,
    })
    .invoke_handler(tauri::generate_handler![get_api_port])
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

      if cfg!(debug_assertions) {
        *port_setup.lock().unwrap() = Some(DEV_API_PORT);
        return Ok(());
      }

      let sidecar_cmd = app
        .shell()
        .sidecar(&sidecar_name)?
        .args(["--server.port=0"]);

      let (mut rx, child) = sidecar_cmd.spawn()?;
      *child_setup.lock().unwrap() = Some(child);

      let port_target = Arc::clone(&port_setup);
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
    .run(move |_app_handle, event| {
      if let RunEvent::Exit = event {
        if let Some(child) = child_exit.lock().unwrap().take() {
          let _ = child.kill();
        }
      }
    });
}
