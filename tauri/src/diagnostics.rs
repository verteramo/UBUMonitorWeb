/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Native OS error reporting for backend startup failures.

use tauri::AppHandle;
#[cfg(not(debug_assertions))]
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

/// Logs a fatal error to `stderr` and displays a native OS modal error dialog in release builds.
///
/// Blocks the calling thread until the user dismisses the dialog.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
/// * `code` - Deterministic failure code shown in the dialog caption (`Error {code}`).
/// * `message` - Detailed error description shown to the user.
pub fn show_fatal_dialog(app: &AppHandle, code: i32, message: &str) {
  let title = format!("Error {code}");
  eprintln!("[{title}] {message}");

  #[cfg(debug_assertions)]
  let _ = app;

  #[cfg(not(debug_assertions))]
  {
    app
      .dialog()
      .message(message)
      .title(&title)
      .kind(MessageDialogKind::Error)
      .blocking_show();
  }
}

/// Displays a native OS modal error dialog and terminates the Tauri application once acknowledged.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`] used to exit the application cleanly.
/// * `code` - Deterministic failure code used in the dialog caption and process exit status.
/// * `message` - Detailed error description shown to the user.
pub fn abort_with_error(app: &AppHandle, code: i32, message: String) {
  let app_handle = app.clone();
  tauri::async_runtime::spawn(async move {
    let dialog_app = app_handle.clone();
    let _ = tauri::async_runtime::spawn_blocking(move || {
      show_fatal_dialog(&dialog_app, code, &message);
    })
    .await;

    app_handle.exit(code);
  });
}
