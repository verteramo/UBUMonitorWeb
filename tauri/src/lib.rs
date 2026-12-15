/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Core Tauri application entry point and plugin wiring.

mod deeplink;
mod diagnostics;
mod metadata;
mod sidecar;

use deeplink::{InitialDeepLink, take_initial_deep_link};
use metadata::ProjectMetadata;
use sidecar::{BackendState, get_api_port};
use tauri::{Manager, RunEvent};

/// Main webview window identifier defined in `tauri.conf.json`.
pub const MAIN_WINDOW_LABEL: &str = "main";

/// Initializes and runs the Tauri application lifecycle.
///
/// # Panics
///
/// Panics if embedded `project.json` is invalid or the Tauri application context fails to build.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let metadata = ProjectMetadata::load();
  let panic_title = metadata.display_name.clone();

  std::panic::set_hook(Box::new(move |info| {
    eprintln!("[{panic_title}] {info}");
  }));

  let scheme_prefix = metadata.scheme_prefix();
  let mut builder = tauri::Builder::default();

  #[cfg(desktop)]
  {
    let single_instance_prefix = scheme_prefix.clone();
    builder = builder.plugin(tauri_plugin_single_instance::init(
      move |app, argv, _cwd| {
        if let Some(url) = argv
          .iter()
          .find(|arg| arg.starts_with(&single_instance_prefix))
        {
          deeplink::dispatch(app, url.clone(), &single_instance_prefix);
        } else {
          deeplink::focus_main_window(app);
        }
      },
    ));
  }

  builder
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_process::init())
    .plugin(tauri_plugin_shell::init())
    .manage(BackendState::default())
    .manage(InitialDeepLink::default())
    .invoke_handler(tauri::generate_handler![
      get_api_port,
      take_initial_deep_link
    ])
    .setup(move |app| {
      #[cfg(desktop)]
      deeplink::register(app.handle(), scheme_prefix);

      sidecar::start(app.handle())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app_handle, event| {
      if let RunEvent::Exit = event {
        app_handle.state::<BackendState>().kill();
      }
    });
}
