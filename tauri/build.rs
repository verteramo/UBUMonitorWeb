/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Cargo build script ensuring a placeholder sidecar binary exists before `tauri_build` runs.

use std::{env, fs, path::PathBuf};

/// External sidecar binary identifier configured in `tauri.conf.json`.
const SIDECAR_NAME: &str = "service";

/// Creates an empty placeholder sidecar binary if absent and invokes `tauri_build`.
fn main() {
  println!("cargo:rerun-if-changed=../project.json");

  if let Ok(target) = env::var("TARGET") {
    let ext = if target.contains("windows") {
      ".exe"
    } else {
      ""
    };
    let bin_path = PathBuf::from("binaries").join(format!("{SIDECAR_NAME}-{target}{ext}"));

    if !bin_path.exists() {
      let _ = fs::create_dir_all("binaries");
      let _ = fs::write(&bin_path, []);
    }
  }

  tauri_build::build()
}
