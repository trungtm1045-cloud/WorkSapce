//! Optional, process-local desktop experiments. No shared PowerToy state.
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Write},
    process::{Child, Stdio},
    sync::{mpsc, Mutex},
    time::Duration,
};

#[derive(Default)]
pub struct Desktop(Mutex<Option<Helper>>);
struct Helper {
    child: Child,
    replies: mpsc::Receiver<String>,
    _dir: tempfile::TempDir,
}
impl Drop for Helper {
    fn drop(&mut self) {
        drop(self.child.stdin.take());
        for _ in 0..20 {
            if let Ok(Some(_)) = self.child.try_wait() {
                return;
            }
            std::thread::sleep(Duration::from_millis(25));
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Desktop {
    pub fn shutdown(&self) {
        if let Ok(mut h) = self.0.lock() {
            h.take();
        }
    }
}
fn launch() -> std::io::Result<Helper> {
    let dir = tempfile::Builder::new()
        .prefix("workspace-desktop-")
        .tempdir()?;
    let exe = dir.path().join("Desktop.exe");
    std::fs::write(
        &exe,
        include_bytes!(concat!(env!("OUT_DIR"), "/Desktop.exe")),
    )?;
    let mut child = crate::hidden_command(exe.to_str().ok_or(std::io::ErrorKind::InvalidInput)?)
        .arg("--host")
        .current_dir(dir.path())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let pipe = child.stdout.take().ok_or(std::io::ErrorKind::BrokenPipe)?;
    let (tx, rx) = mpsc::sync_channel(1);
    std::thread::spawn(move || {
        for line in BufReader::new(pipe).lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                break;
            }
        }
    });
    Ok(Helper {
        child,
        replies: rx,
        _dir: dir,
    })
}
fn valid(action: &str) -> bool {
    matches!(
        action,
        "status"
            | "stop"
            | "apply"
            | "bar"
            | "island"
            | "home"
            | "start"
            | "switch"
            | "quick"
            | "monitor"
            | "usage"
            | "media"
            | "clipboard"
            | "preview"
            | "screens"
            | "theme"
            | "notifications"
    )
}
#[tauri::command(async)]
pub fn desktop_lab(
    window: tauri::Window,
    state: tauri::State<'_, Desktop>,
    action: String,
    config: Value,
) -> Result<Value, String> {
    if window.label() != "main"
        || !valid(&action)
        || !config.is_object()
        || config.to_string().len() > 2048
    {
        return Err("Invalid Desktop request".into());
    }
    let mut guard = state.0.lock().map_err(|_| "Desktop unavailable")?;
    if action == "stop"
        || guard
            .as_mut()
            .is_some_and(|h| !matches!(h.child.try_wait(), Ok(None)))
    {
        guard.take();
    }
    if guard.is_none() {
        if matches!(action.as_str(), "status" | "stop")
            || (action == "apply" && config["replaceBar"] != true)
        {
            return Ok(json!({"active":[]}));
        }
        *guard = Some(launch().map_err(|e| e.to_string())?);
    }
    let helper = guard.as_mut().ok_or("Desktop unavailable")?;
    let request = json!({"action":action,"config":config});
    let result = (|| {
        writeln!(
            helper.child.stdin.as_mut().ok_or("Desktop offline")?,
            "{request}"
        )
        .map_err(|e| e.to_string())?;
        let line = helper
            .replies
            .recv_timeout(Duration::from_secs(5))
            .map_err(|_| "Desktop timeout")?;
        serde_json::from_str::<Value>(&line).map_err(|e| e.to_string())
    })();
    if result.is_err() {
        guard.take();
    }
    result
}
#[test]
fn desktop_scope() {
    for action in [
        "bar",
        "island",
        "home",
        "start",
        "switch",
        "quick",
        "monitor",
        "usage",
        "media",
        "clipboard",
        "preview",
        "screens",
        "theme",
        "notifications",
    ] {
        assert!(valid(action))
    }
    for action in ["", "run", "cmd", "login", "hook", "open_external"] {
        assert!(!valid(action))
    }
}
