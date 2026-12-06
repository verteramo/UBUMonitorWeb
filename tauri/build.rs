/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Cargo build script ensuring a placeholder sidecar binary exists before `tauri_build` runs.

use serde::Deserialize;
use std::{env, fs, path::PathBuf};

/// Subset of root `project.json` needed for sidecar binary resolution at build time.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BuildMetadata {
  name: String,
  service_dir: String,
}

impl BuildMetadata {
  fn sidecar_name(&self) -> String {
    format!("{}-{}", self.name, self.service_dir)
  }
}

/// Raw JSON content of the shared root project metadata file.
const PROJECT_JSON: &str = include_str!("../project.json");

/// Creates an empty placeholder sidecar binary if absent and invokes `tauri_build`.
///
/// # Panics
///
/// Panics if root `project.json` cannot be parsed.
fn main() {
  println!("cargo:rerun-if-changed=../project.json");

  let meta: BuildMetadata =
    serde_json::from_str(PROJECT_JSON).expect("Failed to parse root project.json");

  if let Ok(target) = env::var("TARGET") {
    let ext = if target.contains("windows") {
      ".exe"
    } else {
      ""
    };
    let bin_path = PathBuf::from("binaries").join(format!("{}-{target}{ext}", meta.sidecar_name()));

    if !bin_path.exists() {
      let _ = fs::create_dir_all("binaries");
      let _ = fs::write(&bin_path, []);
    }
  }

  tauri_build::build()
}
