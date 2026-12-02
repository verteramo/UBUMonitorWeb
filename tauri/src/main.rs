/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Desktop application binary entry point.

// Prevents an additional console window on Windows in release builds; do not remove.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

/// Launches the Tauri application runtime.
fn main() {
  app_lib::run();
}
