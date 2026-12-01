use serde::Deserialize;
use std::{env, fs, path::PathBuf};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BuildMetadata {
  sidecar_name: String,
}

const METADATA_JSON: &str = include_str!("src/metadata.json");

fn main() {
  let meta: BuildMetadata =
    serde_json::from_str(METADATA_JSON).expect("Failed to parse src/metadata.json");

  if let Ok(target) = env::var("TARGET") {
    let ext = if target.contains("windows") {
      ".exe"
    } else {
      ""
    };
    let bin_path =
      PathBuf::from("binaries").join(format!("{}-{target}{ext}", meta.sidecar_name));

    if !bin_path.exists() {
      let _ = fs::create_dir_all("binaries");
      let _ = fs::write(&bin_path, []);
    }
  }

  tauri_build::build()
}
