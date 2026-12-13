/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

//! Embedded Spring Boot sidecar lifecycle, port allocation, and TCP readiness probing.

use crate::diagnostics::{abort_with_error, show_fatal_dialog};
use std::{
  net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream},
  sync::{
    Arc, Mutex,
    atomic::{AtomicBool, Ordering},
  },
  time::Duration,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_shell::{
  ShellExt,
  process::{CommandChild, CommandEvent},
};

/// External sidecar binary identifier configured in `tauri.conf.json`.
const SIDECAR_NAME: &str = "service";

/// Default local backend port used when running in debug mode.
const DEV_SERVER_PORT: u16 = 8080;

/// Static CLI arguments passed to the embedded Spring Boot sidecar.
const SIDECAR_ARGS: &[&str] = &["--spring.profiles.include=tauri"];

/// Static environment variables `(key, value)` passed to the embedded Spring Boot sidecar.
const SIDECAR_ENV: &[(&str, &str)] = &[];

/// Spring Boot CLI property name specifying the HTTP server port.
const SERVER_PORT_ARG: &str = "--server.port";

/// Environment variable name exposing the assigned HTTP server port to the sidecar.
const SERVER_PORT_VAR: &str = "SERVER_PORT";

/// Interval between consecutive TCP readiness probes while the sidecar boots.
const PROBE_POLL_INTERVAL: Duration = Duration::from_millis(50);

/// Timeout for each TCP readiness probe against the local backend port.
const PROBE_CONNECT_TIMEOUT: Duration = Duration::from_millis(100);

/// Thread-safe state storing the bound API HTTP port and spawned sidecar process.
#[derive(Default)]
pub struct BackendState {
  port: Arc<Mutex<Option<u16>>>,
  child: Mutex<Option<CommandChild>>,
}

impl BackendState {
  /// Terminates the backend sidecar process if it is currently active.
  pub fn kill(&self) {
    if let Ok(mut guard) = self.child.lock() {
      if let Some(child) = guard.take() {
        let _ = child.kill();
      }
    }
  }
}

/// Reserves an ephemeral TCP port from the OS on loopback and returns its port number.
///
/// # Returns
///
/// * `Ok(u16)` containing an available loopback port number.
/// * `Err(std::io::Error)` if binding to `127.0.0.1:0` failed.
fn find_available_port() -> std::io::Result<u16> {
  let listener = TcpListener::bind(SocketAddr::from((Ipv4Addr::LOCALHOST, 0)))?;
  let port = listener.local_addr()?.port();
  drop(listener);
  Ok(port)
}

/// Polls the loopback TCP socket on a blocking thread until the sidecar accepts connections
/// or terminates prematurely.
///
/// # Arguments
///
/// * `port` - Ephemeral loopback port assigned to the backend sidecar.
/// * `port_target` - Shared state updated with `Some(port)` once the socket accepts connections.
/// * `terminated` - Flag indicating the sidecar exited before becoming ready.
async fn wait_for_port_ready(
  port: u16,
  port_target: Arc<Mutex<Option<u16>>>,
  terminated: Arc<AtomicBool>,
) {
  let _ = tauri::async_runtime::spawn_blocking(move || {
    let addr = SocketAddr::from((Ipv4Addr::LOCALHOST, port));

    while !terminated.load(Ordering::Acquire) {
      if TcpStream::connect_timeout(&addr, PROBE_CONNECT_TIMEOUT).is_ok() {
        *port_target.lock().unwrap() = Some(port);
        return;
      }
      std::thread::sleep(PROBE_POLL_INTERVAL);
    }
  })
  .await;
}

/// Returns the local TCP port assigned to the embedded Spring Boot server.
///
/// # Arguments
///
/// * `state` - Managed [`BackendState`] holding the assigned HTTP port.
///
/// # Returns
///
/// * `Some(u16)` once the backend service is listening on its loopback port.
/// * `None` if the backend service is still starting up or failed to start.
#[tauri::command]
pub fn get_api_port(state: State<'_, BackendState>) -> Option<u16> {
  *state.port.lock().unwrap()
}

/// Spawns the backend sidecar in release builds or binds to [`DEV_SERVER_PORT`] in debug mode.
///
/// # Arguments
///
/// * `app` - Active Tauri [`AppHandle`].
///
/// # Returns
///
/// * `Ok(())` if the sidecar was spawned (or debug port assigned) successfully.
/// * `Err` if port allocation, sidecar resolution, or process spawning failed.
pub fn start(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
  let state = app.state::<BackendState>();

  if cfg!(debug_assertions) {
    *state.port.lock().unwrap() = Some(DEV_SERVER_PORT);
    return Ok(());
  }

  let allocated_port = find_available_port().map_err(|err| {
    show_fatal_dialog(app, 1, &err.to_string());
    err
  })?;

  let mut sidecar_cmd = app
    .shell()
    .sidecar(SIDECAR_NAME)
    .map_err(|err| {
      show_fatal_dialog(app, 1, &err.to_string());
      err
    })?
    .args(SIDECAR_ARGS)
    .arg(format!("{SERVER_PORT_ARG}={allocated_port}"))
    .env(SERVER_PORT_VAR, allocated_port.to_string());

  for &(key, value) in SIDECAR_ENV {
    sidecar_cmd = sidecar_cmd.env(key, value);
  }

  let (mut rx, child) = sidecar_cmd.spawn().map_err(|err| {
    show_fatal_dialog(app, 1, &err.to_string());
    err
  })?;

  *state.child.lock().unwrap() = Some(child);

  let terminated = Arc::new(AtomicBool::new(false));
  let port_target = Arc::clone(&state.port);
  let app_handle = app.clone();

  tauri::async_runtime::spawn(wait_for_port_ready(
    allocated_port,
    Arc::clone(&port_target),
    Arc::clone(&terminated),
  ));

  tauri::async_runtime::spawn(async move {
    let mut stderr_lines = Vec::new();

    while let Some(event) = rx.recv().await {
      match event {
        CommandEvent::Stdout(bytes) => {
          print!("{}", String::from_utf8_lossy(&bytes));
        }
        CommandEvent::Stderr(bytes) => {
          let line = String::from_utf8_lossy(&bytes).trim_end().to_owned();
          if !line.is_empty() {
            stderr_lines.push(line);
          }
        }
        CommandEvent::Error(err) => {
          abort_with_error(&app_handle, 1, err);
          break;
        }
        CommandEvent::Terminated(payload) => {
          terminated.store(true, Ordering::Release);

          if port_target.lock().unwrap().is_none() {
            let code = payload.code.unwrap_or(1);
            let message = stderr_lines.join("\n");
            abort_with_error(&app_handle, code, message);
          }
          break;
        }
        _ => {}
      }
    }
  });

  Ok(())
}
