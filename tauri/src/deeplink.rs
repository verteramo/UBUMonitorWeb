/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Custom URI scheme registration, single-instance routing, cold-start consumption,
//! and main window focusing.

use crate::MAIN_WINDOW_LABEL;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_deep_link::DeepLinkExt;

/// Tauri IPC event channel name delivering incoming OS deep-link callback URLs.
const DEEP_LINK_EVENT: &str = "deep-link-event";

/// Thread-safe state storing a cold-start deep-link URL until consumed once by the frontend.
#[derive(Default)]
pub struct InitialDeepLink(Mutex<Option<String>>);

/// Atomically reads and clears the cold-start deep-link URL so subsequent WebView reloads
/// (such as locale switches) cannot replay an expired SSO callback.
///
/// # Arguments
///
/// * `state` - Managed [`InitialDeepLink`] state holding the launch deep-link URI.
///
/// # Returns
///
/// * `Some(String)` containing the initial deep-link URI on first invocation.
/// * `None` if the application was not launched via deep link or the URI was already consumed.
#[tauri::command]
pub fn take_initial_deep_link(state: State<'_, InitialDeepLink>) -> Option<String> {
  state.0.lock().ok().and_then(|mut guard| guard.take())
}

/// Brings the main application window to the foreground on the UI thread.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
pub fn focus_main_window(app: &AppHandle) {
  let handle = app.clone();
  let _ = app.run_on_main_thread(move || {
    if let Some(window) = handle.get_webview_window(MAIN_WINDOW_LABEL) {
      let _ = window.show();
      let _ = window.unminimize();
      let _ = window.set_focus();
    }
  });
}

/// Focuses the main window and forwards valid deep-link callback URLs to the frontend.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
/// * `raw_url` - Incoming candidate URI string.
/// * `expected_prefix` - Required custom scheme prefix (e.g., `"ubumonitorweb://"`).
pub fn dispatch(app: &AppHandle, raw_url: String, expected_prefix: &str) {
  if !raw_url.starts_with(expected_prefix) {
    return;
  }

  focus_main_window(app);
  let _ = app.emit(DEEP_LINK_EVENT, raw_url);
}

/// Captures any cold-start deep-link CLI argument, registers OS custom URI schemes,
/// and attaches runtime deep-link listeners.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
/// * `scheme_prefix` - Required custom scheme prefix used to validate incoming URIs.
#[cfg(desktop)]
pub fn register(app: &AppHandle, scheme_prefix: String) {
  if let Some(url) = std::env::args()
    .skip(1)
    .find(|arg| arg.starts_with(&scheme_prefix))
  {
    if let Ok(mut guard) = app.state::<InitialDeepLink>().0.lock() {
      *guard = Some(url);
    }
  }

  if let Err(err) = app.deep_link().register_all() {
    log::warn!("Failed to register deep-link schemes: {err}");
  }

  let handle = app.clone();
  app.deep_link().on_open_url(move |event| {
    if let Some(url) = event.urls().first() {
      dispatch(&handle, url.to_string(), &scheme_prefix);
    }
  });
}
