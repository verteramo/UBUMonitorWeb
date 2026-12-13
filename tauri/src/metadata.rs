/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Shared project metadata embedded at compile time from root `project.json`.

use serde::Deserialize;

/// Raw JSON content of the shared root project metadata file.
const PROJECT_JSON: &str = include_str!("../../project.json");

/// Project metadata subset required by the Tauri desktop shell.
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectMetadata {
  /// Human-readable application name displayed in window and dialog titles.
  pub display_name: String,

  /// Custom URI scheme registered for OAuth/deep-link callbacks.
  pub scheme: String,
}

impl ProjectMetadata {
  /// Parses the embedded root `project.json` metadata.
  ///
  /// # Panics
  ///
  /// Panics if the embedded `project.json` cannot be deserialized into [`ProjectMetadata`].
  pub fn load() -> Self {
    serde_json::from_str(PROJECT_JSON).expect("Failed to parse root project.json")
  }

  /// Returns the custom URI scheme prefix (e.g., `"ubumonitorweb://"`).
  pub fn scheme_prefix(&self) -> String {
    format!("{}://", self.scheme)
  }
}
